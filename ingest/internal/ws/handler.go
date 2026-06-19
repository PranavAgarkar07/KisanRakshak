package ws

import (
	"context"
	"encoding/json"
	"log/slog"
	"net/http"
	"sync"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/gorilla/websocket"
	"github.com/jackc/pgx/v5/pgxpool"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool {
		return true
	},
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
}

type AlertBroadcaster struct {
	clients map[*websocket.Conn]bool
	mu      sync.RWMutex
	pool    *pgxpool.Pool
	lastID  string
}

func New(pool *pgxpool.Pool) *AlertBroadcaster {
	return &AlertBroadcaster{
		clients: make(map[*websocket.Conn]bool),
		pool:    pool,
	}
}

func (ab *AlertBroadcaster) RegisterRoutes(r chi.Router) {
	r.Get("/ws/alerts", ab.handleWebSocket)
}

func (ab *AlertBroadcaster) handleWebSocket(w http.ResponseWriter, r *http.Request) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		slog.Error("websocket upgrade failed", "error", err)
		return
	}

	ab.mu.Lock()
	ab.clients[conn] = true
	ab.mu.Unlock()

	slog.Info("websocket client connected", "total_clients", len(ab.clients))

	defer func() {
		ab.mu.Lock()
		delete(ab.clients, conn)
		ab.mu.Unlock()
		conn.Close()
		slog.Info("websocket client disconnected", "total_clients", len(ab.clients))
	}()

	for {
		_, _, err := conn.ReadMessage()
		if err != nil {
			break
		}
	}
}

type alertMessage struct {
	Type          string  `json:"type"`
	DistrictID    string  `json:"district_id"`
	DistrictName  string  `json:"district_name"`
	CDIScore      float64 `json:"cdi_score"`
	AlertLevel    string  `json:"alert_level"`
	TriggeredAt   string  `json:"triggered_at"`
}

func (ab *AlertBroadcaster) PollAlerts(ctx context.Context, interval time.Duration) {
	ticker := time.NewTicker(interval)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			ab.checkAndBroadcast(ctx)
		}
	}
}

func (ab *AlertBroadcaster) checkAndBroadcast(ctx context.Context) {
	rows, err := ab.pool.Query(ctx,
		`SELECT a.id, a.district_id, d.name, a.cdi_score, a.alert_level, a.triggered_at
		 FROM alerts a
		 JOIN districts d ON d.id = a.district_id
		 WHERE a.acknowledged = false
		 ORDER BY a.cdi_score DESC
		 LIMIT 10`)
	if err != nil {
		slog.Warn("alert poll query failed", "error", err)
		return
	}
	defer rows.Close()

	var messages []alertMessage
	for rows.Next() {
		var id, districtID, districtName, alertLevel string
		var cdiScore float64
		var triggeredAt time.Time
		if err := rows.Scan(&id, &districtID, &districtName, &cdiScore, &alertLevel, &triggeredAt); err != nil {
			continue
		}
		messages = append(messages, alertMessage{
			Type:         "alert",
			DistrictID:   districtID,
			DistrictName: districtName,
			CDIScore:     cdiScore,
			AlertLevel:   alertLevel,
			TriggeredAt:  triggeredAt.Format(time.RFC3339),
		})
	}

	if len(messages) == 0 {
		ab.broadcast(json.RawMessage(`{"type":"heartbeat"}`))
		return
	}

	if len(messages) > 0 && messages[0].DistrictID != "" {
		data, err := json.Marshal(messages[0])
		if err == nil {
			ab.broadcast(data)
		}
	}
}

func (ab *AlertBroadcaster) broadcast(data []byte) {
	ab.mu.RLock()
	defer ab.mu.RUnlock()

	for conn := range ab.clients {
		if err := conn.WriteMessage(websocket.TextMessage, data); err != nil {
			slog.Warn("websocket write failed", "error", err)
			conn.Close()
			delete(ab.clients, conn)
		}
	}
}
