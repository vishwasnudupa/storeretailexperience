# 🫙 TupperwareOS — Adaptation Plan

## Adapting RetailOS for Tupperware India (shoptupperware.in)

**Source of inspiration:** [Dry Storage Collection](https://www.shoptupperware.in/collections/dry-storage)

---

## 1. What Tupperware's Business Looks Like

Tupperware India is a **direct-sales + e-commerce hybrid**:

| Channel | How It Works |
|---|---|
| **Consultant Network** | Independent sales consultants hold demos, sell at homes and offices |
| **E-commerce (shoptupperware.in)** | Customers buy online, assigned to a consultant in their state |
| **Brand Stores** | Physical Tupperware stores at select locations |
| **WhatsApp Commerce** | Enquiries via WhatsApp (`+91-9818090371`) |

This is **exactly** the omnichannel silo problem that RetailOS was built to solve — the catalog page even asks users to **"Select your State"** before purchasing, indicating region-specific stock and pricing.

---

## 2. The Silo Problems Tupperware Faces Today

| Problem | Observed Evidence | RetailOS Solution |
|---|---|---|
| **State-wise inventory** | "Select your State" modal before purchase | Spanner `Inventory` table uses `StoreId` mapped to regional warehouses/consultant zones |
| **Consultant attribution** | Every order must be linked to a consultant | New `Consultants` table in Spanner; `Orders` table gets a `ConsultantId` field |
| **Product sets (not single items)** | Products are sold as "Set of 4", "Set of 8", "Set of 12" | `ProductVariants` table added — each variant is a set-size option with its own SKU and price |
| **Volume pricing** | "Buy 4 Get 6", "59% off" promotions | Promotions table handles `BUY_X_GET_Y` and `PERCENTAGE` discount types |
| **Lifetime Warranty tracking** | Tupperware's USP is lifetime warranty | New `WarrantyClaims` table linked to `Orders` and `Customers` |
| **Consultant commission tracking** | Consultants earn on every sale they're attributed to | `CommissionEvents` Pub/Sub topic + BigQuery view |
| **Recipes linked to products** | Site has a Recipes blog | `Recipes` and `RecipeProducts` tables for product-recipe linking |
| **Regional pricing (India)** | ₹ INR pricing, GST inclusive | Currency set to `INR`, `TaxRate` column added to `Pricing` |

---

## 3. Tupperware Product Taxonomy (from the page)

The dry-storage page reveals the full Tupperware India category hierarchy:

```
Products
├── 🍳 Chef Cooking (Cookware)
│   ├── Casserole
│   ├── Frypan
│   ├── Kadhai
│   └── Saucepan
│
├── 🥗 Entertain (Serving)
│   ├── Individual & Table Servers
│   └── Tumblers
│
├── 🫙 Food Conservation ← DRY STORAGE PAGE IS HERE
│   ├── Dry Storage           ← 30+ products observed
│   ├── Freezer Storage Containers
│   ├── Fridge Storage Containers
│   └── Versatile Storage
│
├── 🔪 Kitchen Preparation (Kitchenware)
│   ├── Appliances
│   ├── Knives & Accessories
│   ├── Oil Dispenser
│   └── Peelers
│
├── 🍱 Lunch & Drinks
│   ├── Drink Bottles
│   ├── Lunch Boxes
│   ├── Other
│   └── Thermal Bottles
│
└── 🌡️ Microwave & Oven
    └── Micro Makers
```

### Real Products Scraped from Dry Storage Page

| Product Name | Variant | Price Tier |
|---|---|---|
| MM ROUND #1 200ML | Set of 10 | Multi-set |
| MM Oval Pantry Starter | Set of 12 | Pantry bundle |
| MM Oval #4 (2.3L) | Set of 12 | Large set |
| MM Oval #2 & #3 | Set of 12 (combo) | Combo bundle |
| MM OVAL#2 (1.1L) | Set of 8 | Medium set |
| MM OVAL#3 (1.7L) | Set of 4 | Standard set |
| SUPER STORER SMALL 2.4L | Set of 4 | Standard set |
| MM Rectangular #1 | Set of 4 / 1pc | Both variants |
| SUPER STORER MEDIUM 3L | 1pc / 4pcs | Single + set |
| MM Rect #2 (4.3L) | Set of 4 | Standard set |
| WITHIN REACH CANISTER 800ml | Set of 4 | Standard set |
| SUPER STORER LARGE 5L | Set of 4 | Standard set |
| SMART SAVER #4 | 7pcs | Buy 3 Get 4 deal |
| Smart Saver #3 (1.7L) | 7pcs | Multi-deal |
| Smart Saver #2 | 7pcs | Multi-deal |
| Cubix 1.8L + 2L | Combo (2+2) | Combo |
| UMAMI COLLECTION 500ML | Set of 8 | Premium |
| SMART STORER #4 | 4pcs | Standard |
| MM ROUND #01 200ML | Set of 4 | Small set |
| Umami (With Spoon) | Set of 4 | Premium |
| ULTRA CLEAR OVAL 2.2L | Set of 4 | Clear range |
| ULTRACLEAR 500ML | Set of 4 | Clear range |
| MODULAR SPICE SHAKER | Set of 4 | Kitchen prep |
| Smart Storer #2 (2.5L) | Set of 2 | Small |
| Universal Jar 1.5L | 1pc | Single |
| UNIVERSAL JAR 4.5L | 1pc | Large single |
| Giant Canister 9L | 1pc | Pantry size |
| SMART STORER #1 (1.1L) | 1pc | Single |
| OTT MINI 1.4L | 1pc (with prints) | Seasonal |
| SUPER STORER LARGE (CHILLI) 5L | 1pc | Color variant |
| MM Round #2 440ml | Set of 4 | Small set |
| Store & Serve | Set of 4 | Dual-purpose |

---

## 4. Architecture Adaptations Required

### A. Database Layer (Cloud Spanner)

**New / Modified Tables:**

```
Consultants           — consultant profile, zone, commission tier
ProductVariants       — set-size variants (Set of 4, Set of 8, 1pc)
Products.CapacityMl   — new column: container capacity in ml
Products.SetSize      — new column: number of pieces in set
Pricing.Currency      — default to 'INR' (was 'USD')
Pricing.TaxRate       — GST rate (12% for kitchen plastics)
Orders.ConsultantId   — foreign key to Consultants
Orders.State          — Indian state for regional routing
WarrantyClaims        — lifetime warranty claim tracking
Recipes               — recipe name, description, image
RecipeProducts        — many-to-many: recipes ↔ products
ConsultantZones       — maps Indian states to consultant territories
```

### B. Microservices Layer (GKE)

**New microservice: `consultant-service`**
- Manages consultant profiles, zones, commission tracking
- Accepts `state` input → returns the assigned consultant
- Publishes `commission.earned` events to Pub/Sub on order creation

**Modified: `catalog-service`**
- New endpoints: `/v1/catalog/categories` returns 2-level hierarchy
- `/v1/catalog/products/:id/variants` returns set-size options
- `/v1/catalog/recipes` returns recipe cards
- Product data includes `capacity_ml`, `set_size`, `warranty_years`

**Modified: `order-service`**
- `CreateOrderRequest` gains `consultant_id` and `state` fields
- Publishes `commission.earned` event alongside `order.created`

### C. Frontend (Next.js)

**Tupperware-specific UX additions:**

| Feature | Implementation |
|---|---|
| **State Selector Modal** | Popup before purchasing — sets state cookie, routes to assigned consultant |
| **Consultant Card** | Shows assigned consultant name, photo, WhatsApp link |
| **Set Size Selector** | Product page variant picker: "1pc / Set of 4 / Set of 8" |
| **Capacity Badge** | "2.4L", "500ml" shown as a badge on product card |
| **Lifetime Warranty Badge** | 🛡️ "Lifetime Warranty" on every product card |
| **Recipe Cards** | "How to use" section linking products to recipes |
| **WhatsApp CTA** | Floating WhatsApp button for consultant enquiry |
| **GST Display** | "₹499 (GST Inclusive)" pricing format |
| **Buy X Get Y Banner** | Promotion banner for "Buy 4 Get 6" style offers |

### D. BigQuery Analytics — New Views

```sql
-- Commission report per consultant
v_consultant_commission_summary

-- Top products by Indian state
v_top_products_by_state

-- Warranty claim rate by product line
v_warranty_claim_rate

-- Bundle vs single-unit purchase split
v_bundle_vs_single_revenue
```

### E. Apigee — New Policies

- **Consultant lookup API**: Rate-limited endpoint, consultants authenticated via API key
- **State routing**: Transforms `?state=Karnataka` query param to internal `StoreId` mapping
- **WhatsApp webhook**: Apigee proxy for WhatsApp Cloud API → order-service

---

## 5. What Stays the Same (No Changes)

| Component | Status |
|---|---|
| GKE cluster, Terraform modules | ✅ Unchanged — just change region to `asia-south1` (Mumbai) |
| Cloud Spanner (inventory, orders core) | ✅ Unchanged — add new tables alongside |
| Cloud Pub/Sub event bus | ✅ Add two new topics: `commission-earned`, `warranty-claimed` |
| BigQuery datasets | ✅ Add new tables and views |
| GitHub Actions CI/CD | ✅ Unchanged |
| Helm charts | ✅ Add `consultant-service` deployment |
| Cloud CDN | ✅ Unchanged |

---

## 6. Implementation Priority

| Phase | What to Build | Effort |
|---|---|---|
| **Phase 1** | Tupperware product catalog + Spanner schema additions | 2 days |
| **Phase 2** | Consultant service microservice | 2 days |
| **Phase 3** | Frontend: State modal, variant picker, consultant card | 3 days |
| **Phase 4** | WhatsApp integration via Apigee | 2 days |
| **Phase 5** | BigQuery commission + warranty views | 1 day |
| **Phase 6** | Terraform: switch GKE region to `asia-south1` | 1 day |

**Total: ~11 developer-days** to adapt RetailOS for Tupperware India.

---

## 7. Key Config Changes

```bash
# Change GCP region to Mumbai for low latency in India
GCP_REGION=asia-south1

# Change Spanner config to india-south1
SPANNER_CONFIG=regional-asia-south1

# Currency
DEFAULT_CURRENCY=INR

# GST rate for kitchen plastics (HSN 3924)
DEFAULT_TAX_RATE=0.12
```
