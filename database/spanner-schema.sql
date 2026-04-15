-- =============================================================
-- Cloud Spanner Schema for Retail Omnichannel Platform
-- =============================================================
-- Note: Cloud Spanner uses GoogleSQL dialect.
-- UUIDs are used as primary keys to prevent hotspots.
-- Tables are interleaved where appropriate for co-location.
-- =============================================================

-- -------------------------------------------------------
-- Stores (Physical Retail Locations)
-- -------------------------------------------------------
CREATE TABLE Stores (
  StoreId       STRING(36) NOT NULL,   -- UUID
  StoreName     STRING(255) NOT NULL,
  Region        STRING(100) NOT NULL,
  City          STRING(100),
  Country       STRING(100),
  IsActive      BOOL NOT NULL DEFAULT (TRUE),
  CreatedAt     TIMESTAMP NOT NULL OPTIONS (allow_commit_timestamp=true),
  UpdatedAt     TIMESTAMP NOT NULL OPTIONS (allow_commit_timestamp=true),
) PRIMARY KEY (StoreId);

-- -------------------------------------------------------
-- Products (Global Catalog)
-- -------------------------------------------------------
CREATE TABLE Products (
  ProductId     STRING(36) NOT NULL,   -- UUID
  SKU           STRING(100) NOT NULL,
  Name          STRING(500) NOT NULL,
  Description   STRING(MAX),
  Category      STRING(100),
  Brand         STRING(100),
  ImageUrl      STRING(MAX),
  IsActive      BOOL NOT NULL DEFAULT (TRUE),
  CreatedAt     TIMESTAMP NOT NULL OPTIONS (allow_commit_timestamp=true),
  UpdatedAt     TIMESTAMP NOT NULL OPTIONS (allow_commit_timestamp=true),
) PRIMARY KEY (ProductId);

CREATE UNIQUE INDEX UX_Products_SKU ON Products (SKU);
CREATE INDEX IX_Products_Category ON Products (Category);

-- -------------------------------------------------------
-- Pricing (per Channel: ONLINE / STORE)
-- -------------------------------------------------------
CREATE TABLE Pricing (
  PricingId     STRING(36) NOT NULL,   -- UUID
  ProductId     STRING(36) NOT NULL,
  Channel       STRING(20) NOT NULL,   -- 'ONLINE' | 'STORE'
  StoreId       STRING(36),            -- NULL for ONLINE channel
  BasePrice     NUMERIC NOT NULL,
  SalePrice     NUMERIC,
  Currency      STRING(3) NOT NULL DEFAULT ('USD'),
  EffectiveFrom TIMESTAMP NOT NULL,
  EffectiveTo   TIMESTAMP,
  CreatedAt     TIMESTAMP NOT NULL OPTIONS (allow_commit_timestamp=true),
) PRIMARY KEY (PricingId),
  INTERLEAVE IN PARENT Products ON DELETE CASCADE;

CREATE INDEX IX_Pricing_ProductChannel ON Pricing (ProductId, Channel, EffectiveFrom DESC);

-- -------------------------------------------------------
-- Inventory (Store-Level Real-Time Stock)
-- -------------------------------------------------------
CREATE TABLE Inventory (
  InventoryId     STRING(36) NOT NULL, -- UUID
  ProductId       STRING(36) NOT NULL,
  StoreId         STRING(36) NOT NULL, -- 'ECOMMERCE-WAREHOUSE' for online
  QuantityOnHand  INT64 NOT NULL DEFAULT (0),
  QuantityReserved INT64 NOT NULL DEFAULT (0),
  ReorderPoint    INT64 NOT NULL DEFAULT (10),
  LastRestocked   TIMESTAMP,
  UpdatedAt       TIMESTAMP NOT NULL OPTIONS (allow_commit_timestamp=true),
) PRIMARY KEY (InventoryId);

CREATE UNIQUE INDEX UX_Inventory_ProductStore ON Inventory (ProductId, StoreId);
CREATE INDEX IX_Inventory_StoreId ON Inventory (StoreId);

-- -------------------------------------------------------
-- Customers
-- -------------------------------------------------------
CREATE TABLE Customers (
  CustomerId    STRING(36) NOT NULL,   -- UUID
  Email         STRING(320) NOT NULL,
  FirstName     STRING(100),
  LastName      STRING(100),
  Phone         STRING(20),
  LoyaltyTier   STRING(20) DEFAULT ('BRONZE'), -- BRONZE | SILVER | GOLD | PLATINUM
  LoyaltyPoints INT64 NOT NULL DEFAULT (0),
  CreatedAt     TIMESTAMP NOT NULL OPTIONS (allow_commit_timestamp=true),
  UpdatedAt     TIMESTAMP NOT NULL OPTIONS (allow_commit_timestamp=true),
) PRIMARY KEY (CustomerId);

CREATE UNIQUE INDEX UX_Customers_Email ON Customers (Email);

-- -------------------------------------------------------
-- Orders
-- -------------------------------------------------------
CREATE TABLE Orders (
  OrderId       STRING(36) NOT NULL,   -- UUID
  CustomerId    STRING(36) NOT NULL,
  Channel       STRING(20) NOT NULL,   -- 'ONLINE' | 'STORE' | 'CURBSIDE'
  StoreId       STRING(36),            -- NULL for ONLINE
  Status        STRING(30) NOT NULL DEFAULT ('PENDING'),
                                       -- PENDING | CONFIRMED | SHIPPED | DELIVERED | CANCELLED
  TotalAmount   NUMERIC NOT NULL,
  Currency      STRING(3) NOT NULL DEFAULT ('USD'),
  CreatedAt     TIMESTAMP NOT NULL OPTIONS (allow_commit_timestamp=true),
  UpdatedAt     TIMESTAMP NOT NULL OPTIONS (allow_commit_timestamp=true),
) PRIMARY KEY (OrderId);

CREATE INDEX IX_Orders_CustomerId ON Orders (CustomerId, CreatedAt DESC);
CREATE INDEX IX_Orders_StoreId    ON Orders (StoreId, CreatedAt DESC);
CREATE INDEX IX_Orders_Status     ON Orders (Status, CreatedAt DESC);

-- -------------------------------------------------------
-- Order Line Items (interleaved inside Orders)
-- -------------------------------------------------------
CREATE TABLE OrderItems (
  OrderId       STRING(36) NOT NULL,
  ItemId        STRING(36) NOT NULL,   -- UUID
  ProductId     STRING(36) NOT NULL,
  Quantity      INT64 NOT NULL,
  UnitPrice     NUMERIC NOT NULL,
  LineTotal     NUMERIC NOT NULL,
) PRIMARY KEY (OrderId, ItemId),
  INTERLEAVE IN PARENT Orders ON DELETE CASCADE;

-- -------------------------------------------------------
-- Promotions
-- -------------------------------------------------------
CREATE TABLE Promotions (
  PromotionId   STRING(36) NOT NULL,
  Name          STRING(255) NOT NULL,
  Description   STRING(MAX),
  DiscountType  STRING(20) NOT NULL,   -- 'PERCENTAGE' | 'FIXED'
  DiscountValue NUMERIC NOT NULL,
  Channel       STRING(20) NOT NULL,   -- 'ONLINE' | 'STORE' | 'ALL'
  MinOrderValue NUMERIC,
  StartDate     TIMESTAMP NOT NULL,
  EndDate       TIMESTAMP NOT NULL,
  IsActive      BOOL NOT NULL DEFAULT (TRUE),
  CreatedAt     TIMESTAMP NOT NULL OPTIONS (allow_commit_timestamp=true),
) PRIMARY KEY (PromotionId);

CREATE INDEX IX_Promotions_Active ON Promotions (IsActive, StartDate, EndDate);
