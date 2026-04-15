-- =============================================================
-- Cloud Spanner Schema ADDITIONS for Tupperware India Adaptation
-- Apply on top of the base spanner-schema.sql
-- =============================================================

-- -------------------------------------------------------
-- Consultants (Tupperware Direct Sales Network)
-- -------------------------------------------------------
CREATE TABLE Consultants (
  ConsultantId      STRING(36) NOT NULL,   -- UUID
  UserId            STRING(36),            -- Optional: linked customer account
  Name              STRING(255) NOT NULL,
  Phone             STRING(20) NOT NULL,
  WhatsAppNumber    STRING(20),
  Email             STRING(320),
  ProfileImageUrl   STRING(MAX),
  Zone              STRING(100) NOT NULL,  -- Indian state/city they cover
  CommissionTier    STRING(20) NOT NULL DEFAULT ('STANDARD'),
                                           -- STANDARD | SILVER | GOLD | PLATINUM
  CommissionRate    NUMERIC NOT NULL DEFAULT (0.10),  -- 10% default
  IsActive          BOOL NOT NULL DEFAULT (TRUE),
  JoinedAt          TIMESTAMP NOT NULL OPTIONS (allow_commit_timestamp=true),
  UpdatedAt         TIMESTAMP NOT NULL OPTIONS (allow_commit_timestamp=true),
) PRIMARY KEY (ConsultantId);

CREATE INDEX IX_Consultants_Zone ON Consultants (Zone, IsActive);
CREATE UNIQUE INDEX UX_Consultants_Phone ON Consultants (Phone);

-- -------------------------------------------------------
-- Consultant Zones (maps Indian states to consultants)
-- -------------------------------------------------------
CREATE TABLE ConsultantZones (
  ZoneId        STRING(36) NOT NULL,
  ConsultantId  STRING(36) NOT NULL,
  StateName     STRING(100) NOT NULL,  -- e.g. 'Karnataka', 'Maharashtra'
  City          STRING(100),           -- optional city-level mapping
  IsPrimary     BOOL NOT NULL DEFAULT (TRUE),
  CreatedAt     TIMESTAMP NOT NULL OPTIONS (allow_commit_timestamp=true),
) PRIMARY KEY (ZoneId);

CREATE INDEX IX_ConsultantZones_State ON ConsultantZones (StateName, IsPrimary);

-- -------------------------------------------------------
-- Product Variants (set sizes: 1pc, Set of 2, Set of 4, etc.)
-- -------------------------------------------------------
CREATE TABLE ProductVariants (
  VariantId     STRING(36) NOT NULL,
  ProductId     STRING(36) NOT NULL,
  SKU           STRING(100) NOT NULL,
  VariantName   STRING(200) NOT NULL, -- e.g. "Set of 4", "1pc", "Set of 12"
  SetSize       INT64 NOT NULL DEFAULT (1),  -- number of pieces in the pack
  CapacityMl    INT64,                       -- container capacity in ml
  BasePrice     NUMERIC NOT NULL,
  SalePrice     NUMERIC,
  IsDefault     BOOL NOT NULL DEFAULT (FALSE),
  IsActive      BOOL NOT NULL DEFAULT (TRUE),
  CreatedAt     TIMESTAMP NOT NULL OPTIONS (allow_commit_timestamp=true),
) PRIMARY KEY (VariantId),
  INTERLEAVE IN PARENT Products ON DELETE CASCADE;

CREATE UNIQUE INDEX UX_Variants_SKU ON ProductVariants (SKU);
CREATE INDEX IX_Variants_ProductId ON ProductVariants (ProductId, IsActive);

-- -------------------------------------------------------
-- Recipes (content linked to products)
-- -------------------------------------------------------
CREATE TABLE Recipes (
  RecipeId      STRING(36) NOT NULL,
  Title         STRING(500) NOT NULL,
  Description   STRING(MAX),
  ImageUrl      STRING(MAX),
  PrepTimeMin   INT64,
  ServingCount  INT64,
  IsPublished   BOOL NOT NULL DEFAULT (TRUE),
  CreatedAt     TIMESTAMP NOT NULL OPTIONS (allow_commit_timestamp=true),
  UpdatedAt     TIMESTAMP NOT NULL OPTIONS (allow_commit_timestamp=true),
) PRIMARY KEY (RecipeId);

-- -------------------------------------------------------
-- Recipe ↔ Product Association (many-to-many)
-- -------------------------------------------------------
CREATE TABLE RecipeProducts (
  RecipeId   STRING(36) NOT NULL,
  ProductId  STRING(36) NOT NULL,
) PRIMARY KEY (RecipeId, ProductId);

-- -------------------------------------------------------
-- Warranty Claims (Tupperware Lifetime Warranty)
-- -------------------------------------------------------
CREATE TABLE WarrantyClaims (
  ClaimId       STRING(36) NOT NULL,
  CustomerId    STRING(36) NOT NULL,
  OrderId       STRING(36) NOT NULL,
  ProductId     STRING(36) NOT NULL,
  VariantSKU    STRING(100),
  Issue         STRING(MAX) NOT NULL,
  Status        STRING(30) NOT NULL DEFAULT ('PENDING'),
                                      -- PENDING | APPROVED | REJECTED | RESOLVED
  Resolution    STRING(MAX),
  ClaimedAt     TIMESTAMP NOT NULL OPTIONS (allow_commit_timestamp=true),
  ResolvedAt    TIMESTAMP,
) PRIMARY KEY (ClaimId);

CREATE INDEX IX_WarrantyClaims_Customer ON WarrantyClaims (CustomerId, ClaimedAt DESC);
CREATE INDEX IX_WarrantyClaims_Status   ON WarrantyClaims (Status, ClaimedAt DESC);

-- -------------------------------------------------------
-- ALTER existing tables for Tupperware specifics
-- -------------------------------------------------------

-- Add CapacityMl and SetSize as metadata to Products
ALTER TABLE Products ADD COLUMN CapacityMl   INT64;
ALTER TABLE Products ADD COLUMN WarrantyYears INT64 NOT NULL DEFAULT (100);  -- lifetime = 100yr marker
ALTER TABLE Products ADD COLUMN UsageHint    STRING(500);             -- e.g. "Ideal for pulses, cereals"

-- Add ConsultantId and State to Orders (for attribution + routing)
ALTER TABLE Orders ADD COLUMN ConsultantId STRING(36);
ALTER TABLE Orders ADD COLUMN CustomerState STRING(100);              -- Indian state of buyer

-- Add GST/Tax to Pricing
ALTER TABLE Pricing ADD COLUMN TaxRate  NUMERIC NOT NULL DEFAULT (0.12);  -- 12% GST
ALTER TABLE Pricing ADD COLUMN TaxType  STRING(10) NOT NULL DEFAULT ('GST');

-- Update Pricing currency default to INR (for new rows)
-- (Existing rows can be updated via a DML statement)
