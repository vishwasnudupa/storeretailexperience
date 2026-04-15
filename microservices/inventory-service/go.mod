module retail/inventory-service

go 1.22

require (
	cloud.google.com/go/spanner v1.60.0
	cloud.google.com/go/pubsub  v1.37.0
	github.com/gin-gonic/gin    v1.9.1
	github.com/google/uuid      v1.6.0
	go.opentelemetry.io/contrib/instrumentation/github.com/gin-gonic/gin/otelgin v0.49.0
	go.opentelemetry.io/otel    v1.24.0
	google.golang.org/api       v0.171.0
)
