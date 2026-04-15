'use client';
import { useState, useEffect } from 'react';

// Mock products (in production, fetched from catalog-service via Apigee)
const MOCK_PRODUCTS = [
  { product_id: 'p001', sku: 'SNK-AIR-001', name: 'AeroMax Pro Sneakers', category: 'Footwear', brand: 'AeroStep', base_price: 189.99, sale_price: 149.99, image_url: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&q=80', stock_status: 'in', stock_count: 42 },
  { product_id: 'p002', sku: 'JKT-PREM-002', name: 'Urban Shield Jacket', category: 'Outerwear', brand: 'NordWear', base_price: 329.00, sale_price: null, image_url: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=600&q=80', stock_status: 'in', stock_count: 18 },
  { product_id: 'p003', sku: 'BAG-LUX-003', name: 'Voyager Canvas Tote', category: 'Bags', brand: 'Monta', base_price: 89.00, sale_price: 69.00, image_url: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=600&q=80', stock_status: 'low', stock_count: 5 },
  { product_id: 'p004', sku: 'WATCH-001', name: 'Chronos Elite Watch', category: 'Accessories', brand: 'Helix', base_price: 499.00, sale_price: null, image_url: 'https://images.unsplash.com/photo-1524592094714-0f0654e20314?w=600&q=80', stock_status: 'in', stock_count: 30 },
  { product_id: 'p005', sku: 'SUNGL-001', name: 'Velocity Sunglasses', category: 'Accessories', brand: 'VisionX', base_price: 179.00, sale_price: 129.00, image_url: 'https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=600&q=80', stock_status: 'in', stock_count: 60 },
  { product_id: 'p006', sku: 'DENIM-001', name: 'Core Fit Denim', category: 'Bottoms', brand: 'Rawl', base_price: 129.00, sale_price: null, image_url: 'https://images.unsplash.com/photo-1542272604-787c3835535d?w=600&q=80', stock_status: 'out', stock_count: 0 },
  { product_id: 'p007', sku: 'TEE-GFX-001', name: 'Geometric Graphic Tee', category: 'Tops', brand: 'Rawl', base_price: 59.00, sale_price: 39.00, image_url: 'https://images.unsplash.com/photo-1503341504253-dff4815485f1?w=600&q=80', stock_status: 'in', stock_count: 120 },
  { product_id: 'p008', sku: 'BOOT-001', name: 'Terrain Combat Boots', category: 'Footwear', brand: 'AeroStep', base_price: 259.00, sale_price: null, image_url: 'https://images.unsplash.com/photo-1608256246200-53e635b5b65f?w=600&q=80', stock_status: 'low', stock_count: 3 },
];

const CATEGORIES = ['All', 'Footwear', 'Outerwear', 'Bags', 'Accessories', 'Tops', 'Bottoms'];

const stockLabel = { in: 'In Stock', low: 'Low Stock', out: 'Out of Stock' };
const stockClass = { in: 'badge--in-stock', low: 'badge--low-stock', out: 'badge--out' };
const indicatorClass = { in: 'inventory-indicator--in', low: 'inventory-indicator--low', out: 'inventory-indicator--out' };

function ProductCard({ product, onAddToCart }) {
  const discount = product.sale_price
    ? Math.round((1 - product.sale_price / product.base_price) * 100)
    : null;

  return (
    <article className="product-card" aria-label={product.name}>
      <div className="product-card__image">
        <img src={product.image_url} alt={product.name} loading="lazy" />
        <span className={`product-card__badge ${stockClass[product.stock_status]}`}>
          {stockLabel[product.stock_status]}
        </span>
        {discount && (
          <span className="product-card__badge badge--sale" style={{ top: '0.75rem', right: '0.75rem', left: 'auto' }}>
            -{discount}%
          </span>
        )}
      </div>
      <div className="product-card__body">
        <div className="product-card__category">{product.category} · {product.brand}</div>
        <h3 className="product-card__name">{product.name}</h3>

        {/* Real-time inventory indicator */}
        <div className={`inventory-indicator ${indicatorClass[product.stock_status]}`} style={{ marginBottom: '0.75rem' }}>
          <div className="inventory-indicator__dot" />
          <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
            {product.stock_status === 'in'  ? `${product.stock_count} in stock across channels` :
             product.stock_status === 'low' ? `Only ${product.stock_count} left` :
             'Currently unavailable'}
          </span>
        </div>

        <div className="product-card__price">
          <span className="price-current">${product.sale_price ?? product.base_price}</span>
          {product.sale_price && <span className="price-original">${product.base_price}</span>}
          {discount && <span className="price-discount">Save {discount}%</span>}
        </div>

        <button
          id={`add-to-cart-${product.product_id}`}
          className="btn btn--primary"
          style={{ width: '100%' }}
          disabled={product.stock_status === 'out'}
          onClick={() => onAddToCart(product)}
          aria-label={`Add ${product.name} to cart`}
        >
          {product.stock_status === 'out' ? 'Out of Stock' : '+ Add to Cart'}
        </button>
      </div>
    </article>
  );
}

export default function ProductGrid({ onAddToCart }) {
  const [activeCategory, setActiveCategory] = useState('All');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Simulate API fetch from catalog-service
    const timer = setTimeout(() => setIsLoading(false), 900);
    return () => clearTimeout(timer);
  }, []);

  const filtered = activeCategory === 'All'
    ? MOCK_PRODUCTS
    : MOCK_PRODUCTS.filter(p => p.category === activeCategory);

  return (
    <section id="products" className="section" aria-labelledby="products-heading">
      <div className="container">
        <div className="section__header">
          <span className="section__eyebrow">✦ Live Catalog</span>
          <h2 id="products-heading" className="section__title">Trending Products</h2>
          <p className="section__subtitle">
            Inventory synced in real-time across 500+ stores via Cloud Spanner &amp; Apigee.
          </p>
        </div>

        {/* Category Filter */}
        <div className="filter-bar" role="group" aria-label="Filter by category">
          {CATEGORIES.map(cat => (
            <button
              key={cat}
              id={`filter-${cat.toLowerCase()}`}
              className={`filter-tag${activeCategory === cat ? ' filter-tag--active' : ''}`}
              onClick={() => setActiveCategory(cat)}
              aria-pressed={activeCategory === cat}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Product Grid */}
        {isLoading ? (
          <div className="grid-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} aria-hidden="true">
                <div className="skeleton" style={{ aspectRatio: '1', borderRadius: 'var(--radius-lg)', marginBottom: '1rem' }} />
                <div className="skeleton" style={{ height: '1rem', width: '40%', marginBottom: '0.5rem' }} />
                <div className="skeleton" style={{ height: '1.2rem', width: '80%', marginBottom: '0.75rem' }} />
                <div className="skeleton" style={{ height: '2.5rem', borderRadius: 'var(--radius-full)' }} />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid-4" role="list" aria-label="Product listings">
            {filtered.map(product => (
              <div key={product.product_id} role="listitem">
                <ProductCard product={product} onAddToCart={onAddToCart} />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
