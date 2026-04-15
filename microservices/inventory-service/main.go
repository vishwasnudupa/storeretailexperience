package main

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"os"
	"time"

	"cloud.google.com/go/spanner"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"google.golang.org/api/iterator"
)

// InventoryItem represents stock level for a product at a location
type InventoryItem struct {
	InventoryID      string    `json:"inventory_id"`
	ProductID        string    `json:"product_id"`
	StoreID          string    `json:"store_id"`
	QuantityOnHand   int64     `json:"quantity_on_hand"`
	QuantityReserved int64     `json:"quantity_reserved"`
	QuantityAvailable int64    `json:"quantity_available"`
	ReorderPoint     int64     `json:"reorder_point"`
	IsLowStock       bool      `json:"is_low_stock"`
	UpdatedAt        time.Time `json:"updated_at"`
}

// ReserveRequest is the body for reserving inventory at checkout
type ReserveRequest struct {
	ProductID string `json:"product_id" binding:"required"`
	StoreID   string `json:"store_id" binding:"required"`
	Quantity  int64  `json:"quantity" binding:"required,min=1"`
	OrderID   string `json:"order_id" binding:"required"`
}

var spannerClient *spanner.Client

func main() {
	ctx := context.Background()

	// -- Initialize Spanner client --
	projectID := mustEnv("GCP_PROJECT_ID")
	instanceID := mustEnv("SPANNER_INSTANCE_ID")
	databaseID := mustEnv("SPANNER_DATABASE_ID")
	dbPath := fmt.Sprintf("projects/%s/instances/%s/databases/%s", projectID, instanceID, databaseID)

	var err error
	spannerClient, err = spanner.NewClient(ctx, dbPath)
	if err != nil {
		log.Fatalf("Failed to create Spanner client: %v", err)
	}
	defer spannerClient.Close()

	// -- Gin Router --
	if os.Getenv("ENV") == "production" {
		gin.SetMode(gin.ReleaseMode)
	}
	r := gin.New()
	r.Use(gin.Recovery())
	r.Use(requestLogger())

	// Health & readiness probes for GKE
	r.GET("/healthz", func(c *gin.Context) { c.JSON(http.StatusOK, gin.H{"status": "ok"}) })
	r.GET("/readyz", func(c *gin.Context) {
		if err := spannerClient.Single().Query(ctx, spanner.Statement{SQL: "SELECT 1"}).Do(func(*spanner.Row) error { return nil }); err != nil {
			c.JSON(http.StatusServiceUnavailable, gin.H{"status": "spanner unavailable"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"status": "ready"})
	})

	// Inventory routes
	v1 := r.Group("/v1/inventory")
	{
		// GET /v1/inventory/:product_id — all stores
		v1.GET("/:product_id", getInventoryByProduct)
		// GET /v1/inventory/:product_id/stores/:store_id — specific store
		v1.GET("/:product_id/stores/:store_id", getInventoryByProductAndStore)
		// POST /v1/inventory/reserve — reserve stock at checkout
		v1.POST("/reserve", reserveInventory)
		// POST /v1/inventory/release — release reservation on order cancel
		v1.POST("/release", releaseInventory)
		// PUT /v1/inventory — update/restock
		v1.PUT("/", updateInventory)
	}

	port := getEnvOrDefault("PORT", "8081")
	log.Printf("Inventory service starting on :%s", port)
	if err := r.Run(":" + port); err != nil {
		log.Fatalf("Server failed: %v", err)
	}
}

// getInventoryByProduct returns stock levels across all stores for a product
func getInventoryByProduct(c *gin.Context) {
	productID := c.Param("product_id")
	ctx := c.Request.Context()

	stmt := spanner.Statement{
		SQL: `SELECT InventoryId, ProductId, StoreId, QuantityOnHand, QuantityReserved, ReorderPoint, UpdatedAt
		      FROM Inventory WHERE ProductId = @productId`,
		Params: map[string]interface{}{"productId": productID},
	}

	var items []InventoryItem
	iter := spannerClient.Single().Query(ctx, stmt)
	defer iter.Stop()

	err := iter.Do(func(row *spanner.Row) error {
		var item InventoryItem
		var updatedAt time.Time
		if err := row.Columns(&item.InventoryID, &item.ProductID, &item.StoreID,
			&item.QuantityOnHand, &item.QuantityReserved, &item.ReorderPoint, &updatedAt); err != nil {
			return err
		}
		item.UpdatedAt = updatedAt
		item.QuantityAvailable = item.QuantityOnHand - item.QuantityReserved
		item.IsLowStock = item.QuantityAvailable <= item.ReorderPoint
		items = append(items, item)
		return nil
	})

	if err != nil && err != iterator.Done {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to query inventory"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"product_id": productID, "inventory": items})
}

// getInventoryByProductAndStore returns stock at a specific store
func getInventoryByProductAndStore(c *gin.Context) {
	productID := c.Param("product_id")
	storeID := c.Param("store_id")
	ctx := c.Request.Context()

	stmt := spanner.Statement{
		SQL: `SELECT InventoryId, ProductId, StoreId, QuantityOnHand, QuantityReserved, ReorderPoint, UpdatedAt
		      FROM Inventory WHERE ProductId = @productId AND StoreId = @storeId LIMIT 1`,
		Params: map[string]interface{}{"productId": productID, "storeId": storeID},
	}

	var item InventoryItem
	iter := spannerClient.Single().Query(ctx, stmt)
	defer iter.Stop()

	row, err := iter.Next()
	if err == iterator.Done {
		c.JSON(http.StatusNotFound, gin.H{"error": "inventory record not found"})
		return
	}
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "query failed"})
		return
	}

	var updatedAt time.Time
	row.Columns(&item.InventoryID, &item.ProductID, &item.StoreID,
		&item.QuantityOnHand, &item.QuantityReserved, &item.ReorderPoint, &updatedAt)
	item.UpdatedAt = updatedAt
	item.QuantityAvailable = item.QuantityOnHand - item.QuantityReserved
	item.IsLowStock = item.QuantityAvailable <= item.ReorderPoint

	c.JSON(http.StatusOK, item)
}

// reserveInventory atomically reduces available stock using a Spanner transaction
func reserveInventory(c *gin.Context) {
	var req ReserveRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	ctx := c.Request.Context()

	_, err := spannerClient.ReadWriteTransaction(ctx, func(ctx context.Context, txn *spanner.ReadWriteTransaction) error {
		stmt := spanner.Statement{
			SQL: `SELECT QuantityOnHand, QuantityReserved FROM Inventory
			      WHERE ProductId = @productId AND StoreId = @storeId`,
			Params: map[string]interface{}{"productId": req.ProductID, "storeId": req.StoreID},
		}
		iter := txn.Query(ctx, stmt)
		defer iter.Stop()

		row, err := iter.Next()
		if err == iterator.Done {
			return fmt.Errorf("inventory record not found")
		}
		if err != nil {
			return err
		}

		var onHand, reserved int64
		row.Columns(&onHand, &reserved)
		available := onHand - reserved

		if available < req.Quantity {
			return fmt.Errorf("insufficient stock: available=%d requested=%d", available, req.Quantity)
		}

		mutation := spanner.UpdateMap("Inventory", map[string]interface{}{
			"ProductId":        req.ProductID,
			"StoreId":          req.StoreID,
			"QuantityReserved": reserved + req.Quantity,
			"UpdatedAt":        spanner.CommitTimestamp,
		})
		return txn.BufferWrite([]*spanner.Mutation{mutation})
	})

	if err != nil {
		c.JSON(http.StatusConflict, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "reserved", "quantity": req.Quantity, "order_id": req.OrderID})
}

// releaseInventory reverses a reservation
func releaseInventory(c *gin.Context) {
	var req ReserveRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	ctx := c.Request.Context()

	_, err := spannerClient.ReadWriteTransaction(ctx, func(ctx context.Context, txn *spanner.ReadWriteTransaction) error {
		stmt := spanner.Statement{
			SQL:    `SELECT QuantityReserved FROM Inventory WHERE ProductId = @productId AND StoreId = @storeId`,
			Params: map[string]interface{}{"productId": req.ProductID, "storeId": req.StoreID},
		}
		iter := txn.Query(ctx, stmt)
		defer iter.Stop()

		row, err := iter.Next()
		if err != nil {
			return err
		}
		var reserved int64
		row.Columns(&reserved)

		newReserved := reserved - req.Quantity
		if newReserved < 0 {
			newReserved = 0
		}

		mutation := spanner.UpdateMap("Inventory", map[string]interface{}{
			"ProductId":        req.ProductID,
			"StoreId":          req.StoreID,
			"QuantityReserved": newReserved,
			"UpdatedAt":        spanner.CommitTimestamp,
		})
		return txn.BufferWrite([]*spanner.Mutation{mutation})
	})

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "released", "order_id": req.OrderID})
}

// updateInventory handles restocking
func updateInventory(c *gin.Context) {
	var body struct {
		ProductID      string `json:"product_id" binding:"required"`
		StoreID        string `json:"store_id" binding:"required"`
		QuantityOnHand int64  `json:"quantity_on_hand" binding:"required"`
		ReorderPoint   int64  `json:"reorder_point"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	ctx := c.Request.Context()

	mutation := spanner.InsertOrUpdateMap("Inventory", map[string]interface{}{
		"InventoryId":      uuid.New().String(),
		"ProductId":        body.ProductID,
		"StoreId":          body.StoreID,
		"QuantityOnHand":   body.QuantityOnHand,
		"QuantityReserved": 0,
		"ReorderPoint":     body.ReorderPoint,
		"UpdatedAt":        spanner.CommitTimestamp,
	})

	if _, err := spannerClient.Apply(ctx, []*spanner.Mutation{mutation}); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update inventory"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "inventory updated"})
}

// -- Helpers --
func mustEnv(key string) string {
	val := os.Getenv(key)
	if val == "" {
		log.Fatalf("Required environment variable %s is not set", key)
	}
	return val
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
		log.Printf("[%d] %s %s %s", c.Writer.Status(), c.Request.Method, c.Request.URL.Path, time.Since(start))
	}
}
