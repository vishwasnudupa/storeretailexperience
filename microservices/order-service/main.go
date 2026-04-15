package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"time"

	"cloud.google.com/go/pubsub"
	"cloud.google.com/go/spanner"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

// Order status constants
const (
	StatusPending   = "PENDING"
	StatusConfirmed = "CONFIRMED"
	StatusShipped   = "SHIPPED"
	StatusDelivered = "DELIVERED"
	StatusCancelled = "CANCELLED"
)

type OrderItem struct {
	ProductID string  `json:"product_id"`
	StoreID   string  `json:"store_id"`
	Quantity  int64   `json:"quantity"`
	UnitPrice float64 `json:"unit_price"`
}

type CreateOrderRequest struct {
	CustomerID  string      `json:"customer_id" binding:"required"`
	Channel     string      `json:"channel" binding:"required,oneof=ONLINE STORE CURBSIDE"`
	StoreID     string      `json:"store_id"`
	Items       []OrderItem `json:"items" binding:"required,min=1"`
	Currency    string      `json:"currency"`
}

type OrderEvent struct {
	EventID    string      `json:"event_id"`
	EventType  string      `json:"event_type"`
	OrderID    string      `json:"order_id"`
	CustomerID string      `json:"customer_id"`
	Channel    string      `json:"channel"`
	StoreID    string      `json:"store_id,omitempty"`
	Items      []OrderItem `json:"items"`
	Total      float64     `json:"total"`
	Currency   string      `json:"currency"`
	OccurredAt time.Time   `json:"occurred_at"`
}

var (
	spannerClient *spanner.Client
	pubsubClient  *pubsub.Client
	orderTopic    *pubsub.Topic
)

func main() {
	ctx := context.Background()

	// -- Spanner --
	projectID  := mustEnv("GCP_PROJECT_ID")
	instanceID := mustEnv("SPANNER_INSTANCE_ID")
	databaseID := mustEnv("SPANNER_DATABASE_ID")
	dbPath     := fmt.Sprintf("projects/%s/instances/%s/databases/%s", projectID, instanceID, databaseID)

	var err error
	spannerClient, err = spanner.NewClient(ctx, dbPath)
	if err != nil {
		log.Fatalf("Spanner client error: %v", err)
	}
	defer spannerClient.Close()

	// -- Pub/Sub --
	pubsubClient, err = pubsub.NewClient(ctx, projectID)
	if err != nil {
		log.Fatalf("PubSub client error: %v", err)
	}
	defer pubsubClient.Close()
	orderTopic = pubsubClient.Topic(mustEnv("PUBSUB_ORDER_CREATED_TOPIC"))

	// -- Router --
	if os.Getenv("ENV") == "production" {
		gin.SetMode(gin.ReleaseMode)
	}
	r := gin.New()
	r.Use(gin.Recovery(), requestLogger())

	r.GET("/healthz", func(c *gin.Context) { c.JSON(http.StatusOK, gin.H{"status": "ok"}) })
	r.GET("/readyz", func(c *gin.Context) { c.JSON(http.StatusOK, gin.H{"status": "ready"}) })

	v1 := r.Group("/v1/orders")
	{
		v1.POST("/", createOrder)
		v1.GET("/:order_id", getOrder)
		v1.GET("/customer/:customer_id", getOrdersByCustomer)
		v1.PATCH("/:order_id/status", updateOrderStatus)
		v1.DELETE("/:order_id", cancelOrder)
	}

	port := getEnvOrDefault("PORT", "8083")
	log.Printf("Order service starting on :%s", port)
	r.Run(":" + port)
}

// createOrder places a new order and publishes an event to Pub/Sub
func createOrder(c *gin.Context) {
	var req CreateOrderRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if req.Currency == "" {
		req.Currency = "USD"
	}

	orderID := uuid.New().String()
	var total float64
	mutations := []*spanner.Mutation{}

	// Create order header
	mutations = append(mutations, spanner.InsertMap("Orders", map[string]interface{}{
		"OrderId":     orderID,
		"CustomerId":  req.CustomerID,
		"Channel":     req.Channel,
		"StoreId":     req.StoreID,
		"Status":      StatusPending,
		"TotalAmount": 0, // updated below
		"Currency":    req.Currency,
		"CreatedAt":   spanner.CommitTimestamp,
		"UpdatedAt":   spanner.CommitTimestamp,
	}))

	// Create order items
	for _, item := range req.Items {
		lineTotal := float64(item.Quantity) * item.UnitPrice
		total += lineTotal
		mutations = append(mutations, spanner.InsertMap("OrderItems", map[string]interface{}{
			"OrderId":   orderID,
			"ItemId":    uuid.New().String(),
			"ProductId": item.ProductID,
			"Quantity":  item.Quantity,
			"UnitPrice": item.UnitPrice,
			"LineTotal": lineTotal,
		}))
	}

	// Update total on order header
	mutations = append(mutations, spanner.UpdateMap("Orders", map[string]interface{}{
		"OrderId":     orderID,
		"TotalAmount": total,
	}))

	ctx := c.Request.Context()
	if _, err := spannerClient.Apply(ctx, mutations); err != nil {
		log.Printf("Spanner apply error: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create order"})
		return
	}

	// Publish order-created event to Pub/Sub
	event := OrderEvent{
		EventID:    uuid.New().String(),
		EventType:  "order.created",
		OrderID:    orderID,
		CustomerID: req.CustomerID,
		Channel:    req.Channel,
		StoreID:    req.StoreID,
		Items:      req.Items,
		Total:      total,
		Currency:   req.Currency,
		OccurredAt: time.Now().UTC(),
	}
	eventJSON, _ := json.Marshal(event)
	result := orderTopic.Publish(ctx, &pubsub.Message{Data: eventJSON})
	if _, err := result.Get(ctx); err != nil {
		// Non-fatal: order is created, but analytics may lag
		log.Printf("Warning: failed to publish order event: %v", err)
	}

	c.JSON(http.StatusCreated, gin.H{
		"order_id": orderID,
		"status":   StatusPending,
		"total":    total,
		"currency": req.Currency,
	})
}

// getOrder retrieves a single order by ID
func getOrder(c *gin.Context) {
	orderID := c.Param("order_id")
	ctx := c.Request.Context()

	row, err := spannerClient.Single().ReadRow(ctx, "Orders",
		spanner.Key{orderID},
		[]string{"OrderId", "CustomerId", "Channel", "StoreId", "Status", "TotalAmount", "Currency", "CreatedAt", "UpdatedAt"})
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "order not found"})
		return
	}

	var o struct {
		OrderID    string    `spanner:"OrderId"    json:"order_id"`
		CustomerID string    `spanner:"CustomerId" json:"customer_id"`
		Channel    string    `spanner:"Channel"    json:"channel"`
		StoreID    string    `spanner:"StoreId"    json:"store_id"`
		Status     string    `spanner:"Status"     json:"status"`
		Total      float64   `spanner:"TotalAmount" json:"total"`
		Currency   string    `spanner:"Currency"   json:"currency"`
		CreatedAt  time.Time `spanner:"CreatedAt"  json:"created_at"`
		UpdatedAt  time.Time `spanner:"UpdatedAt"  json:"updated_at"`
	}
	if err := row.ToStruct(&o); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to parse order"})
		return
	}
	c.JSON(http.StatusOK, o)
}

// getOrdersByCustomer lists orders for a customer
func getOrdersByCustomer(c *gin.Context) {
	customerID := c.Param("customer_id")
	ctx := c.Request.Context()

	stmt := spanner.Statement{
		SQL:    `SELECT OrderId, Channel, Status, TotalAmount, Currency, CreatedAt FROM Orders WHERE CustomerId = @id ORDER BY CreatedAt DESC LIMIT 50`,
		Params: map[string]interface{}{"id": customerID},
	}
	iter := spannerClient.Single().Query(ctx, stmt)
	defer iter.Stop()

	var orders []map[string]interface{}
	iter.Do(func(r *spanner.Row) error {
		var orderID, channel, status, currency string
		var total float64
		var createdAt time.Time
		r.Columns(&orderID, &channel, &status, &total, &currency, &createdAt)
		orders = append(orders, map[string]interface{}{
			"order_id": orderID, "channel": channel, "status": status,
			"total": total, "currency": currency, "created_at": createdAt,
		})
		return nil
	})

	c.JSON(http.StatusOK, gin.H{"customer_id": customerID, "orders": orders})
}

// updateOrderStatus changes the status of an existing order
func updateOrderStatus(c *gin.Context) {
	orderID := c.Param("order_id")
	var body struct {
		Status string `json:"status" binding:"required"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	ctx := c.Request.Context()
	mutation := spanner.UpdateMap("Orders", map[string]interface{}{
		"OrderId":   orderID,
		"Status":    body.Status,
		"UpdatedAt": spanner.CommitTimestamp,
	})
	if _, err := spannerClient.Apply(ctx, []*spanner.Mutation{mutation}); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update status"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"order_id": orderID, "new_status": body.Status})
}

// cancelOrder sets order status to CANCELLED
func cancelOrder(c *gin.Context) {
	orderID := c.Param("order_id")
	ctx := c.Request.Context()
	mutation := spanner.UpdateMap("Orders", map[string]interface{}{
		"OrderId":   orderID,
		"Status":    StatusCancelled,
		"UpdatedAt": spanner.CommitTimestamp,
	})
	if _, err := spannerClient.Apply(ctx, []*spanner.Mutation{mutation}); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to cancel order"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"order_id": orderID, "status": StatusCancelled})
}

func mustEnv(key string) string {
	v := os.Getenv(key)
	if v == "" {
		log.Fatalf("Required env var %s not set", key)
	}
	return v
}

func getEnvOrDefault(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}

func requestLogger() gin.HandlerFunc {
	return func(c *gin.Context) {
		start := time.Now()
		c.Next()
		log.Printf("[%d] %s %s %v", c.Writer.Status(), c.Request.Method, c.Request.URL.Path, time.Since(start))
	}
}
