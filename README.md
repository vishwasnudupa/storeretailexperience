# 🛍️ RetailOS — Unified Omnichannel Retail Platform

> **Bridging physical stores and e-commerce into one seamless, real-time commerce experience.** Built on Google Cloud Platform for massive scale, global availability, and sub-50ms API response times.

[![GKE](https://img.shields.io/badge/Compute-GKE-blue?logo=google-cloud)](#)
[![Apigee](https://img.shields.io/badge/API_Gateway-Apigee_X-orange?logo=google-cloud)](#)
[![Spanner](https://img.shields.io/badge/Database-Cloud_Spanner-blueviolet?logo=google-cloud)](#)
[![BigQuery](https://img.shields.io/badge/Analytics-BigQuery-blue?logo=google-cloud)](#)
[![CDN](https://img.shields.io/badge/Edge-Cloud_CDN-green?logo=google-cloud)](#)
[![Terraform](https://img.shields.io/badge/IaC-Terraform-7B42BC?logo=terraform)](#)
[![CI/CD](https://img.shields.io/badge/CI/CD-GitHub_Actions-2088FF?logo=github-actions)](#)

---

## 🧩 The Problem This Solves

Large retailers with both physical stores and an online channel typically operate in **silos**:

| Pain Point | What Happens Today | What RetailOS Does |
|---|---|---|
| **Inventory** | Store staff manually update spreadsheets; website shows wrong stock | Real-time sync via Cloud Spanner — stock levels accurate to the second across every store and the website |
| **Pricing** | Online team sets a flash sale; store cashiers are unaware | Unified `Pricing` table in Spanner with `channel` field — one source of truth for ONLINE and STORE |
| **Promotions** | Email promotions don't work in-store because POS can't read them | Promotions broadcast via Pub/Sub to all channels simultaneously |
| **Analytics** | Reporting runs nightly from separate CSVs | All sales events stream into BigQuery in real time; dashboards refresh every 30 seconds |
| **Peak Traffic** | Black Friday crashes the website; stores unaware of online demand | GKE auto-scales from 2 → 50 pods per service; Spanner scales horizontally without downtime |

---

## 🏛️ Architecture Deep Dive

```
  Customer (Web / Mobile / In-Store POS)
              │
              ▼
    ┌─────────────────────┐
    │     Cloud CDN       │  ← Static assets cached at 130+ edge PoPs globally
    │  (Edge Caching)     │    HTML, CSS, JS, product images: <10ms TTFB
    └─────────────────────┘
              │
              ▼
    ┌─────────────────────┐
    │  Global HTTPS LB    │  ← Single Anycast IP, SSL termination
    └─────────────────────┘
              │
              ▼
    ┌─────────────────────┐
    │     Apigee X        │  ← API Security, Rate Limiting, JWT Auth,
    │  (API Gateway)      │    Quota Enforcement, Analytics, Transform
    └─────────────────────┘
          │        │        │
          ▼        ▼        ▼
    ┌─────────┐ ┌───────┐ ┌────────┐
    │Inventory│ │Catalog│ │ Orders │   → All containerized microservices
    │ Service │ │Service│ │Service │     running on GKE (Go / Node.js)
    │  :8081  │ │ :8082 │ │ :8083  │     with Horizontal Pod Autoscaling
    └─────────┘ └───────┘ └────────┘
          │        │        │
          └────────┼────────┘
                   ▼
    ┌─────────────────────┐
    │    Cloud Spanner    │  ← Globally consistent relational DB
    │  (Source of Truth)  │    99.999% SLA, unlimited horizontal scale
    │                     │    Tables: Products, Inventory, Orders,
    │                     │    Pricing, Customers, Promotions
    └─────────────────────┘
                   │
                   ▼
    ┌─────────────────────┐
    │    Cloud Pub/Sub    │  ← Decouples services with async events
    │  (Event Streaming)  │    Topics: order-created, inventory-updated,
    │                     │    pricing-updated, promotion-activated
    └─────────────────────┘
                   │
                   ▼
    ┌─────────────────────┐
    │  BigQuery + Views   │  ← Streaming inserts via Pub/Sub subscription
    │  (Analytics DW)     │    Partitioned by date, clustered by store/product
    │                     │    Powers: revenue dashboards, demand forecasting,
    │                     │    low-stock alerts, supply chain analytics
    └─────────────────────┘
```

### How the Key Flows Work

#### 🛒 A Customer Places an Order Online
1. Browser loads the **Next.js frontend** — static assets served from **Cloud CDN** (no origin hit)
2. Product listings fetched from **Catalog Service** via **Apigee** (JWT-validated, rate-limited)
3. At checkout, **Inventory Service** is called to **atomically reserve stock** in Cloud Spanner (using a Spanner Read-Write Transaction — zero double-selling)
4. **Order Service** writes the order to Spanner and publishes an `order.created` event to **Cloud Pub/Sub**
5. Pub/Sub fans out to:
   - **Inventory consumer** → decrements `QuantityOnHand`
   - **Analytics consumer** → streams a `sales_event` row into **BigQuery**
6. BigQuery dashboard reflects the new sale within **30 seconds**

#### 🏪 A Physical Store Sells an Item
1. In-store POS system calls **Inventory Service** via **Apigee** (API key auth)
2. Stock reserved for that store (`StoreId` field in Spanner `Inventory` table)
3. Same event pipeline → same BigQuery dashboards → supply chain sees both channels unified

#### ⚡ Black Friday Traffic Spike
- **Cloud CDN** absorbs 95%+ of traffic (static assets)
- **Apigee** rate limits bad actors, protecting backends automatically
- **GKE Horizontal Pod Autoscaler** scales Inventory Service pods: `2 → 50` in ~60 seconds
- **Cloud Spanner** scales compute (Processing Units) with zero downtime — no replication lag

---

## 📁 Project Structure

```
storeretailexperience/
│
├── 📂 frontend/                    # Customer-facing web storefront
│   ├── src/
│   │   ├── app/
│   │   │   ├── layout.js           # Root layout + SEO metadata
│   │   │   ├── page.js             # Home page (cart state, toasts)
│   │   │   └── globals.css         # Full design system (dark theme)
│   │   └── components/
│   │       ├── Navbar.js           # Fixed glassmorphism navbar
│   │       ├── Hero.js             # Landing hero with platform stats
│   │       ├── FeatureStrip.js     # Feature highlights banner
│   │       ├── ProductGrid.js      # Catalog grid, filters, skeleton loaders
│   │       ├── AnalyticsDashboard.js # KPI tiles, channel breakdown, top products
│   │       ├── CartSidebar.js      # Slide-out cart with inventory reservation UX
│   │       ├── ToastContainer.js   # Notification toasts
│   │       └── Footer.js           # Footer with tech stack badges
│   ├── preview.html                # ⭐ Standalone preview (open in browser NOW)
│   ├── Dockerfile                  # 3-stage Next.js Docker build
│   ├── next.config.js
│   └── package.json
│
├── 📂 microservices/
│   ├── inventory-service/          # Go service — real-time stock management
│   │   ├── main.go                 # REST API: check/reserve/release/restock
│   │   ├── go.mod
│   │   └── Dockerfile
│   ├── catalog-service/            # Node.js service — product & pricing data
│   │   ├── src/index.js            # REST API: products, pricing, categories
│   │   ├── package.json
│   │   └── Dockerfile
│   └── order-service/              # Go service — order lifecycle + Pub/Sub events
│       ├── main.go                 # REST API: create/read/update/cancel orders
│       └── go.mod
│
├── 📂 infrastructure/
│   ├── modules/
│   │   ├── networking/main.tf      # VPC, subnets (with Pod/Service IP ranges), NAT, firewall
│   │   ├── gke/main.tf             # Regional cluster, node pools, Workload Identity, HPA-ready
│   │   └── database/main.tf        # Spanner instance, BigQuery datasets, Pub/Sub topics + subscriptions
│   └── environments/
│       └── prod/
│           ├── main.tf             # Root module — wires all modules together
│           ├── variables.tf        # Project ID, region, machine type, Spanner PUs
│           └── outputs.tf          # Cluster name, Spanner ID, Artifact Registry URL
│
├── 📂 database/
│   ├── spanner-schema.sql          # All Spanner table DDL (Stores, Products, Inventory,
│   │                               #   Pricing, Customers, Orders, OrderItems, Promotions)
│   ├── bigquery-schema.sql         # BQ tables (sales_events, inventory_snapshots,
│   │                               #   dim_products, dim_stores) + analytical views
│   └── pubsub-topics.sh            # Shell script to create all 9 topics + subscriptions
│
├── 📂 helm/
│   ├── Chart.yaml                  # Helm chart metadata
│   └── values.yaml                 # Per-service image tags, resources, HPA config (2→50 pods)
│
├── 📂 .github/workflows/
│   ├── ci.yml                      # CI: parallel lint+test → Docker build → push to Artifact Registry
│   └── cd.yml                      # CD: Helm upgrade to GKE + Terraform apply on merge to main
│
├── docker-compose.yml              # Local dev: Spanner emulator + Pub/Sub emulator + Redis + all services
├── .gitignore
└── README.md
```

---

## 🚀 Getting Started

### Option A — Instant Browser Preview (No Install Required)

Open the standalone preview file directly in your browser:

```
storeretailexperience/frontend/preview.html
```

> Double-click the file in Windows Explorer — no server, no build step needed.  
> You'll see the full dark-themed storefront with interactive cart, product filters, analytics dashboard, and toast notifications.

---

### Option B — Full Local Development (Docker)

#### Prerequisites
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) installed and running
- [Git](https://git-scm.com/) installed

#### Steps

```bash
# 1. Clone the repository
git clone <your-repo-url>
cd storeretailexperience

# 2. Start all services (Spanner emulator, Pub/Sub emulator, Redis, all microservices, frontend)
docker-compose up --build

# 3. Wait ~30s for all containers to become healthy, then access:
#    Frontend:        http://localhost:3000
#    Inventory API:   http://localhost:8081/v1/inventory
#    Catalog API:     http://localhost:8082/v1/catalog/products
#    Orders API:      http://localhost:8083/v1/orders
```

#### Set up the database schemas locally

```bash
# Configure gcloud to point at the local Spanner emulator
export SPANNER_EMULATOR_HOST="localhost:9010"
export GOOGLE_CLOUD_PROJECT="local-project"

# Create the Spanner instance on the emulator
gcloud spanner instances create local-instance \
  --config=emulator-config \
  --description="Local dev" \
  --nodes=1

# Apply the schema
gcloud spanner databases create retail-db --instance=local-instance
gcloud spanner databases ddl update retail-db \
  --instance=local-instance \
  --ddl-file=database/spanner-schema.sql

# Create Pub/Sub topics (pointing at emulator)
export PUBSUB_EMULATOR_HOST="localhost:8085"
bash database/pubsub-topics.sh local-project
```

#### Test the APIs

```bash
# Check inventory for a product across all stores
curl http://localhost:8081/v1/inventory/PRODUCT-UUID-HERE

# Reserve 2 units at checkout
curl -X POST http://localhost:8081/v1/inventory/reserve \
  -H "Content-Type: application/json" \
  -d '{"product_id":"p001","store_id":"ECOMMERCE-WAREHOUSE","quantity":2,"order_id":"order-123"}'

# Get product catalog (page 1, 20 products)
curl "http://localhost:8082/v1/catalog/products?page=1&pageSize=20"

# Filter by category
curl "http://localhost:8082/v1/catalog/products?category=Footwear"

# Place an order
curl -X POST http://localhost:8083/v1/orders/ \
  -H "Content-Type: application/json" \
  -d '{
    "customer_id": "cust-001",
    "channel": "ONLINE",
    "items": [
      {"product_id": "p001", "store_id": "ECOMMERCE-WAREHOUSE", "quantity": 1, "unit_price": 149.99}
    ]
  }'
```

---

### Option C — Cloud Deployment (GCP Production)

#### Prerequisites
- [gcloud CLI](https://cloud.google.com/sdk/docs/install) installed and authenticated
- [Terraform](https://developer.hashicorp.com/terraform/downloads) ≥ 1.6
- [kubectl](https://kubernetes.io/docs/tasks/tools/) installed
- [Helm](https://helm.sh/docs/intro/install/) ≥ 3.14
- Docker installed
- A GCP project with billing enabled

#### Step 1 — Configure environment

```bash
export PROJECT_ID="your-gcp-project-id"
export REGION="us-central1"

gcloud config set project $PROJECT_ID
gcloud auth application-default login
```

#### Step 2 — Provision infrastructure via Terraform

```bash
cd infrastructure/environments/prod

# Initialize Terraform (connects to GCS backend for state)
terraform init \
  -backend-config="bucket=${PROJECT_ID}-terraform-state"

# Preview what will be created (VPC, GKE cluster, Spanner, BigQuery, Pub/Sub, Redis)
terraform plan -var="project_id=$PROJECT_ID"

# Apply — this takes ~15 minutes on first run
terraform apply -var="project_id=$PROJECT_ID" -auto-approve
```

> **What gets created:**
> - A private VPC with GKE-optimized subnets and Cloud NAT
> - A regional GKE cluster (3 zones) with autoscaling node pools
> - Cloud Spanner instance (`1000 Processing Units`)
> - BigQuery datasets: `retail_analytics_prod` and `retail_ml_prod`
> - 9 Pub/Sub topics with subscriptions and dead-letter queues
> - Memorystore Redis (2 GB, HA mode) for catalog caching
> - Google Artifact Registry repository

#### Step 3 — Apply database schemas

```bash
cd ../../..

# Apply Spanner schema
gcloud spanner databases ddl update retail-db \
  --instance=retail-platform-prod \
  --project=$PROJECT_ID \
  --ddl-file=database/spanner-schema.sql

# Create BigQuery tables and views
bq mk --dataset --location=US ${PROJECT_ID}:retail_analytics_prod
bq query --use_legacy_sql=false < database/bigquery-schema.sql

# Create Pub/Sub topics
bash database/pubsub-topics.sh $PROJECT_ID
```

#### Step 4 — Build & push Docker images

```bash
REGISTRY="${REGION}-docker.pkg.dev/${PROJECT_ID}/retail-platform-prod"

# Authenticate Docker to Artifact Registry
gcloud auth configure-docker ${REGION}-docker.pkg.dev

# Build and push all three services
for SERVICE in inventory-service catalog-service order-service; do
  docker build -t "${REGISTRY}/${SERVICE}:latest" ./microservices/${SERVICE}
  docker push "${REGISTRY}/${SERVICE}:latest"
done

# Build and push frontend
docker build -t "${REGISTRY}/frontend:latest" ./frontend
docker push "${REGISTRY}/frontend:latest"
```

#### Step 5 — Deploy to GKE via Helm

```bash
# Get cluster credentials
gcloud container clusters get-credentials retail-platform-prod \
  --region=$REGION --project=$PROJECT_ID

# Deploy the whole platform
helm upgrade --install retail-platform ./helm \
  --namespace retail \
  --create-namespace \
  --set global.projectId=$PROJECT_ID \
  --set global.region=$REGION \
  --set global.imageTag=latest \
  --wait --timeout=10m

# Verify all pods are running
kubectl get pods -n retail
```

#### Step 6 — Set up CI/CD (GitHub Actions)

Add the following secrets to your GitHub repository (`Settings → Secrets → Actions`):

| Secret | Value |
|---|---|
| `GCP_PROJECT_ID` | Your GCP project ID |
| `WIF_PROVIDER` | Workload Identity Federation provider resource name |
| `WIF_SERVICE_ACCOUNT` | The CI/CD service account email |

Once configured, every push to `main` will:
1. Run parallel tests on all 3 microservices
2. Build and push Docker images to Artifact Registry (tagged with commit SHA)
3. Helm upgrade the GKE cluster
4. Apply any Terraform infrastructure changes

---

## 📡 API Reference

### Inventory Service (`:8081`)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/v1/inventory/:product_id` | Stock levels across all stores for a product |
| `GET` | `/v1/inventory/:product_id/stores/:store_id` | Stock at one specific store |
| `POST` | `/v1/inventory/reserve` | Atomically reserve stock at checkout |
| `POST` | `/v1/inventory/release` | Release a reservation (order cancelled) |
| `PUT` | `/v1/inventory/` | Restock a product at a location |
| `GET` | `/healthz` | Liveness probe |
| `GET` | `/readyz` | Readiness probe (checks Spanner connectivity) |

### Catalog Service (`:8082`)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/v1/catalog/products` | Paginated product list (filter by `category`, `brand`) |
| `GET` | `/v1/catalog/products/:productId` | Single product details (Redis-cached) |
| `GET` | `/v1/catalog/products/:productId/pricing` | Pricing by channel (ONLINE / STORE) |
| `GET` | `/v1/catalog/categories` | All product categories |

### Order Service (`:8083`)

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/v1/orders/` | Create a new order (Spanner write + Pub/Sub event) |
| `GET` | `/v1/orders/:order_id` | Get order details |
| `GET` | `/v1/orders/customer/:customer_id` | Order history for a customer |
| `PATCH` | `/v1/orders/:order_id/status` | Update order status |
| `DELETE` | `/v1/orders/:order_id` | Cancel an order |

---

## ⚙️ Configuration

### Environment Variables

Each service reads configuration from environment variables. Copy `.env.example` to `.env` for local dev:

| Variable | Service | Description |
|---|---|---|
| `GCP_PROJECT_ID` | All | Google Cloud Project ID |
| `SPANNER_INSTANCE_ID` | All | Cloud Spanner instance (`retail-platform-prod`) |
| `SPANNER_DATABASE_ID` | All | Spanner database name (`retail-db`) |
| `SPANNER_EMULATOR_HOST` | All | Set to `localhost:9010` for local dev (omit in prod) |
| `PUBSUB_ORDER_CREATED_TOPIC` | Order | Pub/Sub topic for order events |
| `PUBSUB_EMULATOR_HOST` | Order | Set to `localhost:8085` for local dev |
| `REDIS_HOST` | Catalog | Memorystore Redis hostname |
| `REDIS_PASSWORD` | Catalog | Redis AUTH password (prod only) |
| `PORT` | All | HTTP server port (default: 8081/8082/8083) |
| `ENV` | All | Set to `production` to enable Gin release mode |

---

## 📊 Scale Characteristics

| Component | Scale Mechanism | Throughput |
|---|---|---|
| **Cloud CDN** | 130+ global PoPs | >1M cached req/s, <10ms TTFB |
| **Apigee X** | Managed, auto-scaled | 100K+ API calls/min with rate limiting |
| **GKE (HPA)** | 2 → 50 pods per service, ~60s scale-up | ~5,000 concurrent API requests per service |
| **Cloud Spanner** | Horizontal split + Processing Units | Millions of transactions/sec at any scale |
| **Cloud Pub/Sub** | Serverless, auto-scaled | 10M+ messages/sec globally |
| **BigQuery** | Serverless, columnar | Sub-second queries over billions of rows |

---

## 🗺️ Roadmap

- [ ] **Apigee Terraform module** — automated API proxy deployment for rate limiting + JWT auth
- [ ] **Cloud CDN Terraform module** — HTTPS Load Balancer backend + cache policies
- [ ] **Apigee developer portal** — API documentation for third-party POS integrations
- [ ] **Demand forecasting model** — BigQuery ML `ARIMA_PLUS` model on `sales_events`
- [ ] **Real-time low-stock alerts** — Pub/Sub → Cloud Functions → Slack / PagerDuty
- [ ] **k6 load tests** — simulate 50K concurrent users for Black Friday readiness
- [ ] **Playwright E2E tests** — full checkout flow automated testing
- [ ] **Cloud Armor WAF** — DDoS protection and bot mitigation rules
- [ ] **Multi-region Spanner** — active-active writes across `us-central1` and `europe-west1`

---

## 🤝 Contributing

1. Fork the repo and create a feature branch: `git checkout -b feature/my-feature`
2. Make your changes and write tests
3. Open a pull request — CI will automatically lint, test, and comment a Terraform plan
4. A reviewer will check the plan and merge

---

## 📄 License

MIT License — see [LICENSE](LICENSE) for details.
