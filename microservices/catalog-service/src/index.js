'use strict';

const express   = require('express');
const { Spanner } = require('@google-cloud/spanner');
const redis     = require('redis');
const pino      = require('pino');
const pinoHttp  = require('pino-http');
const helmet    = require('helmet');
const compression = require('compression');
const Joi       = require('joi');
require('dotenv').config();

// -------------------------------------------------------
// Logger
// -------------------------------------------------------
const logger = pino({ level: process.env.LOG_LEVEL || 'info' });

// -------------------------------------------------------
// Spanner Client
// -------------------------------------------------------
const spanner  = new Spanner({ projectId: process.env.GCP_PROJECT_ID });
const instance = spanner.instance(process.env.SPANNER_INSTANCE_ID);
const db       = instance.database(process.env.SPANNER_DATABASE_ID);

// -------------------------------------------------------
// Redis (Memorystore) Cache Client
// -------------------------------------------------------
const redisClient = redis.createClient({
  socket: { host: process.env.REDIS_HOST || '127.0.0.1', port: 6379 },
  password: process.env.REDIS_PASSWORD || undefined,
});
redisClient.on('error', (err) => logger.error({ err }, 'Redis client error'));
redisClient.connect().then(() => logger.info('Redis connected'));

const CACHE_TTL_SECONDS = 60; // 1-minute cache for product listings

// -------------------------------------------------------
// Express App
// -------------------------------------------------------
const app = express();
app.use(helmet());
app.use(compression());
app.use(express.json());
app.use(pinoHttp({ logger }));

// Health probes
app.get('/healthz', (_req, res) => res.json({ status: 'ok' }));
app.get('/readyz',  async (_req, res) => {
  try {
    await db.run('SELECT 1');
    res.json({ status: 'ready' });
  } catch (err) {
    res.status(503).json({ status: 'spanner unavailable' });
  }
});

// -------------------------------------------------------
// Routes — /v1/catalog
// -------------------------------------------------------
const router = express.Router();

/**
 * GET /v1/catalog/products
 * Query params: category, brand, page, pageSize
 */
router.get('/products', async (req, res) => {
  const { category, brand, page = 1, pageSize = 20 } = req.query;
  const cacheKey = `catalog:products:${category || 'all'}:${brand || 'all'}:${page}:${pageSize}`;

  // Try cache first
  try {
    const cached = await redisClient.get(cacheKey);
    if (cached) {
      return res.set('X-Cache', 'HIT').json(JSON.parse(cached));
    }
  } catch (err) {
    logger.warn({ err }, 'Redis get failed, proceeding without cache');
  }

  let sql = `SELECT ProductId, SKU, Name, Description, Category, Brand, ImageUrl, IsActive
             FROM Products WHERE IsActive = TRUE`;
  const params = {};
  const types  = {};

  if (category) {
    sql += ` AND Category = @category`;
    params.category = category;
    types.category  = { type: 'string' };
  }
  if (brand) {
    sql += ` AND Brand = @brand`;
    params.brand = brand;
    types.brand  = { type: 'string' };
  }

  const offset = (parseInt(page) - 1) * parseInt(pageSize);
  sql += ` ORDER BY Name LIMIT @limit OFFSET @offset`;
  params.limit  = parseInt(pageSize);
  params.offset = offset;
  types.limit   = { type: 'int64' };
  types.offset  = { type: 'int64' };

  try {
    const [rows] = await db.run({ sql, params, types });
    const products = rows.map(r => ({
      product_id:  r.toJSON().ProductId,
      sku:         r.toJSON().SKU,
      name:        r.toJSON().Name,
      description: r.toJSON().Description,
      category:    r.toJSON().Category,
      brand:       r.toJSON().Brand,
      image_url:   r.toJSON().ImageUrl,
    }));

    const payload = { products, page: parseInt(page), page_size: parseInt(pageSize) };

    // Store in cache
    try {
      await redisClient.setEx(cacheKey, CACHE_TTL_SECONDS, JSON.stringify(payload));
    } catch (cacheErr) {
      logger.warn({ cacheErr }, 'Redis set failed');
    }

    return res.set('X-Cache', 'MISS').json(payload);
  } catch (err) {
    logger.error({ err }, 'Failed to fetch products');
    return res.status(500).json({ error: 'Failed to fetch products' });
  }
});

/**
 * GET /v1/catalog/products/:productId
 */
router.get('/products/:productId', async (req, res) => {
  const { productId } = req.params;
  const cacheKey = `catalog:product:${productId}`;

  try {
    const cached = await redisClient.get(cacheKey);
    if (cached) return res.set('X-Cache', 'HIT').json(JSON.parse(cached));
  } catch (_) {}

  try {
    const [rows] = await db.run({
      sql: `SELECT ProductId, SKU, Name, Description, Category, Brand, ImageUrl, CreatedAt
            FROM Products WHERE ProductId = @productId AND IsActive = TRUE LIMIT 1`,
      params:  { productId },
      types:   { productId: { type: 'string' } },
    });

    if (rows.length === 0) return res.status(404).json({ error: 'Product not found' });

    const p = rows[0].toJSON();
    const product = {
      product_id: p.ProductId, sku: p.SKU, name: p.Name, description: p.Description,
      category: p.Category, brand: p.Brand, image_url: p.ImageUrl, created_at: p.CreatedAt,
    };

    await redisClient.setEx(cacheKey, CACHE_TTL_SECONDS * 5, JSON.stringify(product)).catch(() => {});
    return res.set('X-Cache', 'MISS').json(product);
  } catch (err) {
    logger.error({ err }, 'Failed to fetch product');
    return res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /v1/catalog/products/:productId/pricing
 * Returns pricing for all channels (ONLINE + STOREs)
 */
router.get('/products/:productId/pricing', async (req, res) => {
  const { productId } = req.params;
  const { channel } = req.query;

  let sql = `SELECT PricingId, Channel, StoreId, BasePrice, SalePrice, Currency, EffectiveFrom, EffectiveTo
             FROM Pricing WHERE ProductId = @productId AND (EffectiveTo IS NULL OR EffectiveTo > CURRENT_TIMESTAMP())`;
  const params = { productId };
  const types  = { productId: { type: 'string' } };

  if (channel) {
    sql += ` AND Channel = @channel`;
    params.channel = channel;
    types.channel  = { type: 'string' };
  }

  try {
    const [rows] = await db.run({ sql, params, types });
    const pricing = rows.map(r => {
      const d = r.toJSON();
      return {
        pricing_id:    d.PricingId,
        channel:       d.Channel,
        store_id:      d.StoreId,
        base_price:    parseFloat(d.BasePrice),
        sale_price:    d.SalePrice ? parseFloat(d.SalePrice) : null,
        currency:      d.Currency,
        effective_from: d.EffectiveFrom,
        effective_to:  d.EffectiveTo,
      };
    });
    return res.json({ product_id: productId, pricing });
  } catch (err) {
    logger.error({ err }, 'Failed to fetch pricing');
    return res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /v1/catalog/categories
 */
router.get('/categories', async (_req, res) => {
  const cacheKey = 'catalog:categories';
  try {
    const cached = await redisClient.get(cacheKey);
    if (cached) return res.json(JSON.parse(cached));
  } catch (_) {}

  try {
    const [rows] = await db.run({ sql: `SELECT DISTINCT Category FROM Products WHERE IsActive = TRUE ORDER BY Category` });
    const categories = rows.map(r => r.toJSON().Category).filter(Boolean);
    await redisClient.setEx(cacheKey, 300, JSON.stringify({ categories })).catch(() => {});
    return res.json({ categories });
  } catch (err) {
    return res.status(500).json({ error: 'Internal server error' });
  }
});

app.use('/v1/catalog', router);

// -------------------------------------------------------
// Start Server
// -------------------------------------------------------
const PORT = process.env.PORT || 8082;
app.listen(PORT, () => logger.info(`Catalog service listening on :${PORT}`));

module.exports = app;
