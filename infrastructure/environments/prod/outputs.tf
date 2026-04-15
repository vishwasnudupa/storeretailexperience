output "gke_cluster_name" {
  description = "Name of the GKE cluster"
  value       = module.gke.cluster_name
}

output "gke_cluster_endpoint" {
  description = "GKE cluster API endpoint"
  value       = module.gke.cluster_endpoint
  sensitive   = true
}

output "spanner_instance_id" {
  description = "Cloud Spanner instance ID"
  value       = module.database.spanner_instance_id
}

output "bigquery_dataset_id" {
  description = "BigQuery analytics dataset ID"
  value       = module.database.bigquery_dataset_id
}

output "artifact_registry_url" {
  description = "Artifact Registry Docker repository URL"
  value       = "${var.region}-docker.pkg.dev/${var.project_id}/retail-platform-${var.environment}"
}

output "redis_host" {
  description = "Memorystore Redis host"
  value       = google_redis_instance.catalog_cache.host
  sensitive   = true
}
