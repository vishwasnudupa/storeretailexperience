# =============================================================
# Terraform Module: Database (Spanner + BigQuery + Pub/Sub)
# =============================================================

# --------------------------------------------------
# Cloud Spanner Instance + Database
# --------------------------------------------------
resource "google_spanner_instance" "retail" {
  name             = "retail-platform-${var.environment}"
  config           = "regional-${var.region}"
  display_name     = "Retail Platform ${title(var.environment)}"
  processing_units = var.processing_units
  project          = var.project_id

  labels = {
    environment = var.environment
    managed-by  = "terraform"
  }
}

resource "google_spanner_database" "retail_db" {
  instance                 = google_spanner_instance.retail.name
  name                     = "retail-db"
  project                  = var.project_id
  version_retention_period = "7d"
  deletion_protection      = true

  database_dialect = "GOOGLE_STANDARD_SQL"
}

# --------------------------------------------------
# BigQuery Datasets
# --------------------------------------------------
resource "google_bigquery_dataset" "analytics" {
  dataset_id                 = "retail_analytics_${var.environment}"
  friendly_name              = "Retail Analytics ${title(var.environment)}"
  description                = "Sales data, inventory snapshots, demand forecasting"
  location                   = "US"
  project                    = var.project_id
  default_partition_expiration_ms = 157680000000  # 5 years

  labels = {
    environment = var.environment
    managed-by  = "terraform"
  }
}

resource "google_bigquery_dataset" "ml_datasets" {
  dataset_id    = "retail_ml_${var.environment}"
  friendly_name = "Retail ML Datasets ${title(var.environment)}"
  description   = "Feature store and training datasets for demand forecasting models"
  location      = "US"
  project       = var.project_id
}

# --------------------------------------------------
# Cloud Pub/Sub Topics
# --------------------------------------------------
locals {
  topics = [
    "order-created",
    "order-status-updated",
    "order-cancelled",
    "inventory-updated",
    "inventory-low-stock-alert",
    "sales-events-ingest",
    "inventory-snapshot-ingest",
    "pricing-updated",
    "promotion-activated",
  ]
}

resource "google_pubsub_topic" "topics" {
  for_each = toset(local.topics)
  name     = "${each.value}-${var.environment}"
  project  = var.project_id

  message_retention_duration = "604800s"  # 7 days

  labels = {
    environment = var.environment
    managed-by  = "terraform"
  }
}

resource "google_pubsub_subscription" "order_created_inventory" {
  name    = "order-created-inventory-sub-${var.environment}"
  topic   = google_pubsub_topic.topics["order-created"].name
  project = var.project_id

  ack_deadline_seconds       = 60
  message_retention_duration = "604800s"
  retain_acked_messages      = false

  retry_policy {
    minimum_backoff = "10s"
    maximum_backoff = "300s"
  }

  dead_letter_policy {
    dead_letter_topic     = google_pubsub_topic.topics["order-cancelled"].id
    max_delivery_attempts = 5
  }
}

resource "google_pubsub_subscription" "sales_events_bq" {
  name    = "sales-events-bigquery-sub-${var.environment}"
  topic   = google_pubsub_topic.topics["sales-events-ingest"].name
  project = var.project_id

  ack_deadline_seconds = 120

  bigquery_config {
    table            = "${var.project_id}.${google_bigquery_dataset.analytics.dataset_id}.sales_events"
    use_topic_schema = false
    write_metadata   = false
  }

  depends_on = [google_bigquery_dataset.analytics]
}
