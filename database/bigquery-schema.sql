-- =============================================================
-- BigQuery Schema for Retail Omnichannel Analytics Platform
-- =============================================================
-- All tables are partitioned by event date and clustered
-- for maximum query efficiency and cost optimization.
-- =============================================================

-- Dataset: retail_analytics
-- Run: bq mk --dataset --location=US $PROJECT_ID:retail_analytics

-- -------------------------------------------------------
-- Fact Table: Sales Events (Streaming Insert Target)
-- -------------------------------------------------------
-- bq mk --table \
--   --time_partitioning_field event_date \
--   --clustering_fields store_id,product_id,channel \
--   retail_analytics.sales_events \
--   database/bigquery-schema.sql  <-- reference this file

CREATE TABLE IF NOT EXISTS `retail_analytics.sales_events` (
  event_id          STRING NOT NULL,
  order_id          STRING NOT NULL,
  customer_id       STRING,
  product_id        STRING NOT NULL,
  sku               STRING NOT NULL,
  product_name      STRING,
  category          STRING,
  brand             STRING,
  store_id          STRING,            -- NULL for ONLINE
  channel           STRING NOT NULL,   -- ONLINE | STORE | CURBSIDE
  quantity          INT64 NOT NULL,
  unit_price        FLOAT64 NOT NULL,
  line_total        FLOAT64 NOT NULL,
  discount_amount   FLOAT64,
  currency          STRING,
  region            STRING,
  city              STRING,
  country           STRING,
  event_timestamp   TIMESTAMP NOT NULL,
  event_date        DATE NOT NULL      -- Partition key
)
PARTITION BY event_date
CLUSTER BY store_id, product_id, channel
OPTIONS (
  description = 'Streaming sales events from all channels (online and physical stores)',
  partition_expiration_days = 1825  -- 5 years
);

-- -------------------------------------------------------
-- Fact Table: Inventory Snapshots (Daily batch)
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS `retail_analytics.inventory_snapshots` (
  snapshot_id          STRING NOT NULL,
  product_id           STRING NOT NULL,
  sku                  STRING NOT NULL,
  store_id             STRING NOT NULL,
  channel              STRING NOT NULL,
  quantity_on_hand     INT64 NOT NULL,
  quantity_reserved    INT64 NOT NULL,
  quantity_available   INT64 NOT NULL,
  reorder_point        INT64,
  is_below_reorder     BOOL,
  snapshot_timestamp   TIMESTAMP NOT NULL,
  snapshot_date        DATE NOT NULL
)
PARTITION BY snapshot_date
CLUSTER BY store_id, product_id
OPTIONS (
  description = 'Daily inventory snapshots for trend analysis and demand forecasting'
);

-- -------------------------------------------------------
-- Dimension Table: Products
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS `retail_analytics.dim_products` (
  product_id    STRING NOT NULL,
  sku           STRING NOT NULL,
  name          STRING,
  category      STRING,
  brand         STRING,
  is_active     BOOL,
  created_at    TIMESTAMP,
  updated_at    TIMESTAMP
)
OPTIONS (
  description = 'Product dimension table synced from Cloud Spanner'
);

-- -------------------------------------------------------
-- Dimension Table: Stores
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS `retail_analytics.dim_stores` (
  store_id      STRING NOT NULL,
  store_name    STRING,
  region        STRING,
  city          STRING,
  country       STRING,
  is_active     BOOL,
  created_at    TIMESTAMP
)
OPTIONS (
  description = 'Store dimension table synced from Cloud Spanner'
);

-- -------------------------------------------------------
-- Aggregated View: Daily Revenue by Channel
-- -------------------------------------------------------
CREATE OR REPLACE VIEW `retail_analytics.v_daily_revenue_by_channel` AS
SELECT
  event_date,
  channel,
  region,
  COUNT(DISTINCT order_id)  AS total_orders,
  COUNT(*)                  AS total_items_sold,
  SUM(line_total)           AS gross_revenue,
  SUM(discount_amount)      AS total_discounts,
  SUM(line_total - COALESCE(discount_amount, 0)) AS net_revenue
FROM `retail_analytics.sales_events`
GROUP BY event_date, channel, region;

-- -------------------------------------------------------
-- Aggregated View: Top Products by Store
-- -------------------------------------------------------
CREATE OR REPLACE VIEW `retail_analytics.v_top_products_by_store` AS
SELECT
  event_date,
  store_id,
  product_id,
  sku,
  product_name,
  category,
  SUM(quantity)   AS units_sold,
  SUM(line_total) AS revenue
FROM `retail_analytics.sales_events`
WHERE store_id IS NOT NULL
GROUP BY event_date, store_id, product_id, sku, product_name, category;

-- -------------------------------------------------------
-- Aggregated View: Low Stock Alert
-- -------------------------------------------------------
CREATE OR REPLACE VIEW `retail_analytics.v_low_stock_alerts` AS
SELECT
  s.snapshot_date,
  s.store_id,
  d.store_name,
  s.product_id,
  p.sku,
  p.name AS product_name,
  s.quantity_available,
  s.reorder_point
FROM `retail_analytics.inventory_snapshots` s
JOIN `retail_analytics.dim_products` p ON s.product_id = p.product_id
JOIN `retail_analytics.dim_stores` d ON s.store_id = d.store_id
WHERE s.is_below_reorder = TRUE
  AND s.snapshot_date = CURRENT_DATE();
