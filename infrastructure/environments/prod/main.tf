# =============================================================
# Terraform Root Module — Production Environment
# =============================================================
terraform {
  required_version = ">= 1.6.0"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.0"
    }
    google-beta = {
      source  = "hashicorp/google-beta"
      version = "~> 5.0"
    }
  }
  backend "gcs" {
    bucket = "retail-platform-terraform-state"
    prefix = "prod"
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
}

provider "google-beta" {
  project = var.project_id
  region  = var.region
}

# --------------------------------------------------
# Enable Required GCP APIs
# --------------------------------------------------
resource "google_project_service" "apis" {
  for_each = toset([
    "container.googleapis.com",
    "spanner.googleapis.com",
    "bigquery.googleapis.com",
    "bigquerystorage.googleapis.com",
    "pubsub.googleapis.com",
    "apigee.googleapis.com",
    "compute.googleapis.com",
    "cloudcdn.googleapis.com",
    "artifactregistry.googleapis.com",
    "dataflow.googleapis.com",
    "memorystore.googleapis.com",
    "secretmanager.googleapis.com",
    "monitoring.googleapis.com",
    "logging.googleapis.com",
    "cloudtrace.googleapis.com",
  ])
  service            = each.value
  disable_on_destroy = false
}

# --------------------------------------------------
# Networking Module
# --------------------------------------------------
module "networking" {
  source     = "../../modules/networking"
  project_id = var.project_id
  region     = var.region
  environment = var.environment
  depends_on = [google_project_service.apis]
}

# --------------------------------------------------
# GKE Module
# --------------------------------------------------
module "gke" {
  source              = "../../modules/gke"
  project_id          = var.project_id
  region              = var.region
  environment         = var.environment
  network_id          = module.networking.network_id
  subnet_id           = module.networking.subnet_id
  pods_range_name     = module.networking.pods_range_name
  services_range_name = module.networking.services_range_name
  depends_on          = [module.networking]
}

# --------------------------------------------------
# Database Module (Spanner + BigQuery + Pub/Sub)
# --------------------------------------------------
module "database" {
  source      = "../../modules/database"
  project_id  = var.project_id
  region      = var.region
  environment = var.environment
  depends_on  = [google_project_service.apis]
}

# --------------------------------------------------
# Artifact Registry
# --------------------------------------------------
resource "google_artifact_registry_repository" "retail_repo" {
  location      = var.region
  repository_id = "retail-platform-${var.environment}"
  description   = "Docker images for retail platform microservices"
  format        = "DOCKER"
  depends_on    = [google_project_service.apis]
}

# --------------------------------------------------
# Memorystore (Redis) for catalog caching
# --------------------------------------------------
resource "google_redis_instance" "catalog_cache" {
  name           = "retail-catalog-cache-${var.environment}"
  tier           = "STANDARD_HA"
  memory_size_gb = 2
  region         = var.region
  redis_version  = "REDIS_7_0"
  auth_enabled   = true
  network        = module.networking.network_id
  depends_on     = [module.networking]
}

# --------------------------------------------------
# Secret Manager — App Secrets
# --------------------------------------------------
resource "google_secret_manager_secret" "spanner_connection" {
  secret_id = "spanner-connection-${var.environment}"
  replication {
    auto {}
  }
}
