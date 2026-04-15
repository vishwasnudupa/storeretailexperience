# =============================================
# Dockerfile — Inventory Service (Go)
# Multi-stage build for minimal image size
# =============================================
FROM golang:1.22-alpine AS builder
WORKDIR /app

# Install dependencies
RUN apk add --no-cache git ca-certificates tzdata

COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -ldflags="-w -s" -o /inventory-service .

# ---- Final minimal image (scratch) ----
FROM scratch
COPY --from=builder /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/
COPY --from=builder /usr/share/zoneinfo /usr/share/zoneinfo
COPY --from=builder /inventory-service /inventory-service

EXPOSE 8081
ENTRYPOINT ["/inventory-service"]
