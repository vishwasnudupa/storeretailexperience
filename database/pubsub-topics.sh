#!/usr/bin/env bash
# =============================================================
# Pub/Sub Topics & Subscriptions Setup Script
# =============================================================
# Run this after Terraform has provisioned the GCP project.
# Usage: ./pubsub-topics.sh <PROJECT_ID>
# =============================================================
set -euo pipefail

PROJECT_ID="${1:-YOUR_PROJECT_ID}"

echo "→ Configuring Pub/Sub for project: $PROJECT_ID"
gcloud config set project "$PROJECT_ID"

# --------------------------------------------------
# Helper function
# --------------------------------------------------
create_topic_and_sub() {
  local TOPIC=$1
  local SUB=$2
  local ACK_DEADLINE=${3:-60}

  echo "  Creating topic: $TOPIC"
  gcloud pubsub topics create "$TOPIC" --quiet || echo "    Topic $TOPIC already exists"

  echo "  Creating subscription: $SUB → $TOPIC"
  gcloud pubsub subscriptions create "$SUB" \
    --topic="$TOPIC" \
    --ack-deadline="$ACK_DEADLINE" \
    --message-retention-duration="7d" \
    --quiet || echo "    Subscription $SUB already exists"
}

# --------------------------------------------------
# Order Events
# --------------------------------------------------
echo ""
echo "→ Order Topics"
create_topic_and_sub "order-created"               "order-created-inventory-sub"   60
create_topic_and_sub "order-created"               "order-created-analytics-sub"   120
create_topic_and_sub "order-status-updated"        "order-status-notification-sub" 30
create_topic_and_sub "order-cancelled"             "order-cancelled-inventory-sub" 60

# --------------------------------------------------
# Inventory Events
# --------------------------------------------------
echo ""
echo "→ Inventory Topics"
create_topic_and_sub "inventory-updated"           "inventory-updated-analytics-sub"   60
create_topic_and_sub "inventory-low-stock-alert"   "inventory-low-stock-ops-sub"       30

# --------------------------------------------------
# Analytics Pipeline (Dataflow sink)
# --------------------------------------------------
echo ""
echo "→ Analytics Ingest Topics"
create_topic_and_sub "sales-events-ingest"         "sales-events-bigquery-sub"     120
create_topic_and_sub "inventory-snapshot-ingest"   "inventory-snapshot-bq-sub"     120

# --------------------------------------------------
# Price & Promotion Sync
# --------------------------------------------------
echo ""
echo "→ Price Sync Topics"
create_topic_and_sub "pricing-updated"             "pricing-catalog-sync-sub"      30
create_topic_and_sub "promotion-activated"         "promotion-broadcast-sub"       30

echo ""
echo "✅ All Pub/Sub topics and subscriptions configured for project: $PROJECT_ID"
