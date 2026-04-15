# 📁 tupperware-adaptation — Complete Guide

> Adapting **RetailOS** for **Tupperware India** — deploy, manage, and maintain the dry storage storefront.

---

## 📂 What's in this folder

| File | Purpose |
|---|---|
| `storefront-preview.html` | ⭐ Standalone browser preview — no server needed |
| `ADAPTATION_PLAN.md` | Full technical design: every schema, API, and UI change needed |
| `spanner-schema-additions.sql` | New Spanner tables (Consultants, Variants, Recipes, WarrantyClaims) + ALTERs |
| `bigquery-views-tupperware.sql` | Tupperware-specific analytics views (commissions, state revenue, GST, warranty) |
| `README.md` | This file — deploy, run, and manage the storefront |

---

## 🚀 Part 1 — Deploy the Storefront

There are three deployment methods depending on how much infrastructure you want to set up.

---

### Method A — Local browser preview (instant, no install)

Just double-click the file in Windows Explorer:

```
storeretailexperience/
  tupperware-adaptation/
    storefront-preview.html   ← double-click this
```

The page opens immediately in your default browser with:
- All 30 real Tupperware Dry Storage products (with images from shoptupperware.in CDN)
- INR pricing, GST, lifetime warranty badges
- Fully working cart, state selector, consultant card, WhatsApp button
- Category filter, set-size variant picker, recipe strip

> ✅ **Use this for demos, stakeholder reviews, and design feedback. Requires no server.**

---

### Method B — Serve over a local network (share with team)

If you have **Python** installed:

```bash
# Navigate to the folder
cd c:\Users\vishw\Downloads\storeretailexperience\tupperware-adaptation

# Start a local HTTP server on port 8080
python -m http.server 8080
```

If you have **Node.js** installed:

```bash
npx http-server ./tupperware-adaptation -p 8080 --cors
```

Then anyone on your local network can access:
```
http://<your-ip>:8080/storefront-preview.html
```

> ✅ **Use this to share the preview with others on your office/home network.**

---

### Method C — Deploy to Google Cloud Storage (public URL, production-grade)

This hosts the storefront preview as a static website served through **Cloud CDN** — fast globally.

#### Step 1 — Create a GCS bucket

```bash
export PROJECT_ID="your-gcp-project-id"
export BUCKET="tupperware-storefront-preview"

# Create a public Cloud Storage bucket
gcloud storage buckets create gs://$BUCKET \
  --project=$PROJECT_ID \
  --location=ASIA-SOUTH1 \
  --uniform-bucket-level-access

# Make it publicly readable
gcloud storage buckets add-iam-policy-binding gs://$BUCKET \
  --member=allUsers \
  --role=roles/storage.objectViewer
```

#### Step 2 — Upload the storefront

```bash
# Upload the preview page
gcloud storage cp \
  storefront-preview.html \
  gs://$BUCKET/index.html

# Set MIME type explicitly
gcloud storage objects update gs://$BUCKET/index.html \
  --content-type="text/html"
```

#### Step 3 — Enable static website serving

```bash
# Set index page
gcloud storage buckets update gs://$BUCKET \
  --web-main-page-suffix=index.html \
  --web-error-page=index.html
```

Your storefront is now live at:
```
https://storage.googleapis.com/tupperware-storefront-preview/index.html
```

#### Step 4 (Optional) — Put Cloud CDN in front for speed

```bash
# Create a backend bucket linked to Cloud CDN
gcloud compute backend-buckets create tupperware-backend \
  --gcs-bucket-name=$BUCKET \
  --enable-cdn \
  --project=$PROJECT_ID

# Create URL map + HTTP(S) LB
gcloud compute url-maps create tupperware-lb \
  --default-backend-bucket=tupperware-backend

gcloud compute target-http-proxies create tupperware-proxy \
  --url-map=tupperware-lb

gcloud compute forwarding-rules create tupperware-rule \
  --global \
  --target-http-proxy=tupperware-proxy \
  --ports=80
```

> ✅ **Use this for beta testing, internal demos, investor links, or staging environments.**

---

### Method D — Full Production Deployment (GKE + Next.js)

When you're ready to go production — serving real orders via the GKE microservices:

#### Step 1 — Provision infrastructure (India region)

```bash
cd infrastructure/environments/prod

# Override region to Mumbai
terraform init
terraform plan \
  -var="project_id=$PROJECT_ID" \
  -var="region=asia-south1"

terraform apply \
  -var="project_id=$PROJECT_ID" \
  -var="region=asia-south1" \
  -auto-approve
```

#### Step 2 — Apply Tupperware database schemas

```bash
# 1. Apply base schema first (if not done already)
gcloud spanner databases ddl update retail-db \
  --instance=retail-platform-prod \
  --project=$PROJECT_ID \
  --ddl-file=database/spanner-schema.sql

# 2. Then apply the Tupperware additions
gcloud spanner databases ddl update retail-db \
  --instance=retail-platform-prod \
  --project=$PROJECT_ID \
  --ddl-file=tupperware-adaptation/spanner-schema-additions.sql

# 3. Apply BigQuery views
bq query \
  --project_id=$PROJECT_ID \
  --use_legacy_sql=false \
  < tupperware-adaptation/bigquery-views-tupperware.sql
```

#### Step 3 — Build and push Docker images

```bash
REGISTRY="asia-south1-docker.pkg.dev/${PROJECT_ID}/retail-platform-prod"

gcloud auth configure-docker asia-south1-docker.pkg.dev

# Build all services + frontend
for SERVICE in inventory-service catalog-service order-service; do
  docker build -t "${REGISTRY}/${SERVICE}:latest" ./microservices/${SERVICE}
  docker push "${REGISTRY}/${SERVICE}:latest"
done

docker build -t "${REGISTRY}/frontend:latest" ./frontend
docker push "${REGISTRY}/frontend:latest"
```

#### Step 4 — Deploy to GKE

```bash
gcloud container clusters get-credentials retail-platform-prod \
  --region=asia-south1 \
  --project=$PROJECT_ID

helm upgrade --install tupperware-platform ./helm \
  --namespace tupperware \
  --create-namespace \
  --set global.projectId=$PROJECT_ID \
  --set global.region=asia-south1 \
  --set global.imageTag=latest \
  --set global.currency=INR \
  --set global.taxRate=0.12 \
  --wait --timeout=10m

# Check all pods are running
kubectl get pods -n tupperware
```

#### Step 5 — Point the frontend to live APIs

In `frontend/src/app/page.js`, update the API base URL to the GKE Load Balancer IP:

```js
const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'https://<your-apigee-hostname>';
```

---

## 🛠️ Part 2 — Managing the Page

### How to update product listings

All products are defined in the `PRODUCTS` array inside `storefront-preview.html` (lines ~480–510).

#### Add a new product

Find the `PRODUCTS` array and add an entry:

```js
{ 
  id:'p021',                            // unique ID, increment from last
  name:'NEW PRODUCT NAME (Set of 4)',   // exact name from Tupperware India
  cat:'Super Storer',                   // must match a filter: 'MM Oval' | 'Super Storer' | 'Smart Saver' | 'Ultra Clear' | 'Canister' | 'Rectangular'
  capacity:'2.4L',                      // container capacity
  setSize:4,                            // number of pieces
  stock:'in',                           // 'in' | 'low' | 'out'
  count:35,                             // stock count to show
  price:799,                            // selling price in INR
  mrp:1399,                             // MRP (strikethrough price)
  img:'https://www.shoptupperware.in/cdn/shop/files/YOUR_IMAGE.jpg?v=xxxxx',  // image URL from shoptupperware.in
  badge:'sale',                         // null | 'sale' | 'new' | 'bundle'
  deal:'Buy 2 Get 2'                    // null or deal text shown in badge
},
```

> **How to get the image URL**: On shoptupperware.in, right-click any product image → "Copy image address". Use that URL directly.

#### Update stock levels

Find the product by `id` in the `PRODUCTS` array and change:

```js
stock: 'low',   // change from 'in' to 'low'
count: 3,       // how many left
```

#### Mark a product as out of stock

```js
stock: 'out',
count: 0,
```

The "Add to Cart" button automatically disables.

---

### How to update pricing

Find the product entry and change:

```js
price: 649,    // new selling price (INR)
mrp:   999,    // updated MRP
```

The discount percentage is calculated automatically: `Math.round((1 - price/mrp) * 100)`.

---

### How to add a promotional banner

The promo banner is near line ~350 in `storefront-preview.html`:

```html
<div class="promo-banner">
  <div class="promo-banner__icon">🎯</div>
  <div class="promo-banner__text">
    <h3>YOUR OFFER HEADLINE HERE</h3>
    <p>Supporting text · Stock info</p>
  </div>
  <div class="promo-banner__action">
    <button ... onclick="addToCart('p001')">Grab Deal ›</button>
  </div>
</div>
```

Change the `h3` text, `p` text, and `onclick="addToCart('pXXX')"` to point to the product you're promoting.

---

### How to add or update a consultant

Consultants are defined in the `CONSULTANTS` map in the `<script>` section:

```js
const CONSULTANTS = {
  'Karnataka':    { name:'Priya Sharma',   zone:'Bengaluru region', init:'P' },
  'Maharashtra':  { name:'Anita Desai',    zone:'Mumbai & Pune',    init:'A' },
  // Add more states:
  'Rajasthan':    { name:'Neha Joshi',     zone:'Jaipur & Jodhpur', init:'N' },
};
```

| Field | What it does |
|---|---|
| Key (e.g. `'Rajasthan'`) | Must match exactly one of the 23 state names in the `STATES` array |
| `name` | Consultant's full name shown in the consultant card |
| `zone` | City/region description shown below the name |
| `init` | Single letter shown in the avatar circle when no photo is set |

The `DEFAULT_CONSULTANT` is shown for states with no specific mapping:

```js
const DEFAULT_CONSULTANT = { name:'Sunita Rao', zone:'Your region', init:'S' };
```

---

### How to change the WhatsApp number

Find this line near the bottom of `<body>`:

```html
<button class="whatsapp-fab" onclick="window.open('https://wa.me/919818090371?...')">
```

Also update the consultant WhatsApp link in the consultant bar template:

```html
<a id="whatsapp-consultant" href="https://wa.me/91XXXXXXXXXX" target="_blank">
```

Replace `91XXXXXXXXXX` with the country code (`91`) + 10-digit number.

---

### How to add a new product category / filter

1. Add a filter button in the **filter bar** section:

```html
<button class="sub-filter-tag" onclick="filterCat('Lunch Box',this)">Lunch Boxes</button>
```

2. Make sure the `cat` field on new products matches **exactly** what you pass to `filterCat`:

```js
{ id:'p030', ..., cat:'Lunch Box', ... }
```

The `filterCat('All', btn)` always shows everything — it's a catch-all.

---

### How to update the top banner text

The red topbar at the very top of the page:

```html
<div class="topbar">
  🎉 Buy Tupperware Products worth ₹3,000 & get FREE shipping | Lifetime Warranty on all products
</div>
```

Just change the text inside the `<div>` tag.

---

### How to update the collection description

The hero section text is here:

```html
<p class="collection-hero__desc">
  Organize your kitchen with Tupperware India's airtight dry storage containers...
</p>
```

Edit the paragraph text directly. The hero stats (30+ products, 12 set sizes, etc.) are hard-coded below it and should be updated when the catalog grows.

---

## 🔄 Part 3 — Updating the Page Over Time

### When Tupperware India adds new products

1. Visit [shoptupperware.in/collections/dry-storage](https://www.shoptupperware.in/collections/dry-storage)
2. Find the new product's image URL (right-click → copy image address)
3. Add a new entry to the `PRODUCTS` array in `storefront-preview.html`
4. Re-upload to GCS (if deployed): `gcloud storage cp storefront-preview.html gs://$BUCKET/index.html`

### When a promotion ends

1. Set the product's `badge` to `null` and `deal` to `null`
2. Update the promo banner text or remove the banner `<div class="promo-banner">` block

### When stock changes at a regional warehouse

In the standalone preview, stock is hardcoded. In the full production system (GKE + Spanner), stock is fetched live from the **inventory-service** via Apigee. The `count` and `stock` fields would come from:

```
GET /v1/inventory/{product_id}?state=Karnataka
```

To update the preview, just change the `count` and `stock` values in the `PRODUCTS` array.

### Seasonal catalog updates (quarterly)

Tupperware India typically updates its catalog quarterly. Workflow:

```
1. Scrape new products from shoptupperware.in (or receive catalog PDF from Tupperware)
2. Update PRODUCTS array with new items
3. Mark discontinued products: stock: 'out', count: 0  (or remove entirely)
4. Update prices if MRP has changed
5. Refresh consultant assignments (CONSULTANTS map) if territories change
6. Re-deploy: gcloud storage cp storefront-preview.html gs://$BUCKET/index.html
```

---

## 🧩 Part 4 — Connecting to Live Microservices

When you're ready to move from the static preview to live data, replace the hardcoded `PRODUCTS` array with a live API call to the **catalog-service**:

```js
// Replace the static PRODUCTS const with this:
let PRODUCTS = [];

async function loadProducts() {
  try {
    const response = await fetch('/v1/catalog/products?category=dry-storage', {
      headers: { 'Authorization': 'Bearer ' + getJWT() }
    });
    const data = await response.json();
    PRODUCTS = data.products;
    renderProducts(PRODUCTS);
  } catch (err) {
    console.error('Failed to load products:', err);
    // Fallback: use hardcoded PRODUCTS
  }
}

// Call this on page load instead of the setTimeout skeleton reveal:
document.addEventListener('DOMContentLoaded', async () => {
  await loadProducts();
  document.getElementById('skeleton-grid').style.display = 'none';
  document.getElementById('product-grid').style.display  = 'grid';
});
```

Similarly for inventory:

```js
async function getStockForState(productId, state) {
  const res = await fetch(`/v1/inventory/${productId}?state=${state}`);
  const data = await res.json();
  return { stock: data.stockStatus, count: data.quantityOnHand };
}
```

---

## 🌐 Part 5 — Environment Summary

| Setting | Value |
|---|---|
| GCP Region | `asia-south1` (Mumbai) |
| Spanner Config | `regional-asia-south1` |
| Currency | `INR` |
| GST Rate | `12%` (HSN 3924 — plastic kitchenware) |
| Free Shipping Threshold | ₹3,000 |
| Shipping Below Threshold | ₹99 |
| Default Consultant Fallback | Sunita Rao |
| WhatsApp Number | `+91-9818090371` |
| Warranty Years | 100 (lifetime marker) |
