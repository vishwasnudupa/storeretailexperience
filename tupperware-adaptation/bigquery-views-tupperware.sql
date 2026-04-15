-- =============================================================
-- BigQuery Additional Views for Tupperware India Analytics
-- Add to the retail_analytics dataset
-- =============================================================

-- -------------------------------------------------------
-- Consultant Commission Summary (per consultant, per day)
-- -------------------------------------------------------
CREATE OR REPLACE VIEW `retail_analytics.v_consultant_commission_summary` AS
SELECT
  DATE(e.event_date)                  AS sale_date,
  o.consultant_id,
  c.name                              AS consultant_name,
  c.zone                              AS consultant_zone,
  c.commission_tier,
  COUNT(DISTINCT e.order_id)          AS orders_attributed,
  SUM(e.line_total)                   AS gross_sales,
  SUM(e.line_total * c.commission_rate) AS commission_earned
FROM `retail_analytics.sales_events` e
-- Note: consultant data would be synced from Spanner to BQ as a dimension table
JOIN `retail_analytics.dim_consultants` c ON e.consultant_id = c.consultant_id
GROUP BY 1, 2, 3, 4, 5;

-- -------------------------------------------------------
-- Top Products by Indian State
-- -------------------------------------------------------
CREATE OR REPLACE VIEW `retail_analytics.v_top_products_by_state` AS
SELECT
  event_date,
  customer_state,
  product_id,
  sku,
  product_name,
  category,
  SUM(quantity)   AS units_sold,
  SUM(line_total) AS revenue_inr
FROM `retail_analytics.sales_events`
WHERE customer_state IS NOT NULL
GROUP BY 1, 2, 3, 4, 5, 6
ORDER BY event_date DESC, revenue_inr DESC;

-- -------------------------------------------------------
-- Bundle vs Single Unit Purchase Analysis
-- -------------------------------------------------------
CREATE OR REPLACE VIEW `retail_analytics.v_bundle_vs_single_revenue` AS
SELECT
  event_date,
  CASE
    WHEN set_size = 1 THEN 'Single Unit'
    WHEN set_size BETWEEN 2 AND 4 THEN 'Small Bundle (2-4pc)'
    WHEN set_size BETWEEN 5 AND 8 THEN 'Medium Bundle (5-8pc)'
    ELSE 'Large Bundle (9pc+)'
  END                              AS purchase_type,
  COUNT(DISTINCT order_id)         AS orders,
  SUM(quantity)                    AS packs_sold,
  SUM(line_total)                  AS revenue_inr,
  AVG(line_total / NULLIF(quantity, 0)) AS avg_pack_price
FROM `retail_analytics.sales_events`
WHERE set_size IS NOT NULL
GROUP BY 1, 2;

-- -------------------------------------------------------
-- Warranty Claim Rate by Product Line
-- (Requires warranty_claims streaming table)
-- -------------------------------------------------------
CREATE OR REPLACE VIEW `retail_analytics.v_warranty_claim_rate` AS
SELECT
  p.category,
  p.product_name,
  COUNT(DISTINCT s.order_id)       AS total_units_sold,
  COUNT(DISTINCT w.claim_id)       AS warranty_claims,
  SAFE_DIVIDE(
    COUNT(DISTINCT w.claim_id),
    COUNT(DISTINCT s.order_id)
  ) * 100                          AS claim_rate_pct
FROM `retail_analytics.sales_events` s
JOIN `retail_analytics.dim_products` p ON s.product_id = p.product_id
LEFT JOIN `retail_analytics.warranty_claims` w ON s.order_id = w.order_id
GROUP BY 1, 2
ORDER BY claim_rate_pct DESC;

-- -------------------------------------------------------
-- Daily Revenue in INR with GST breakdown
-- -------------------------------------------------------
CREATE OR REPLACE VIEW `retail_analytics.v_daily_revenue_inr` AS
SELECT
  event_date,
  channel,
  customer_state,
  SUM(line_total)                   AS gross_revenue_inr,
  SUM(line_total / 1.12)            AS revenue_ex_gst,     -- 12% GST back-calculation
  SUM(line_total - line_total/1.12) AS gst_collected,
  COUNT(DISTINCT order_id)          AS total_orders,
  SUM(quantity)                     AS total_units
FROM `retail_analytics.sales_events`
GROUP BY 1, 2, 3;

-- -------------------------------------------------------
-- Dim table: Consultants (synced from Spanner)
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS `retail_analytics.dim_consultants` (
  consultant_id     STRING NOT NULL,
  name              STRING,
  phone             STRING,
  zone              STRING,
  commission_tier   STRING,
  commission_rate   FLOAT64,
  is_active         BOOL,
  joined_at         TIMESTAMP
)
OPTIONS (description = 'Consultant dimension synced from Cloud Spanner');

-- -------------------------------------------------------
-- Fact table: Warranty Claims (streaming from Pub/Sub)
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS `retail_analytics.warranty_claims` (
  claim_id      STRING NOT NULL,
  customer_id   STRING,
  order_id      STRING,
  product_id    STRING,
  variant_sku   STRING,
  issue         STRING,
  status        STRING,
  claimed_date  DATE,
  resolved_date DATE
)
PARTITION BY claimed_date
OPTIONS (description = 'Warranty claim events streaming from Cloud Pub/Sub');
