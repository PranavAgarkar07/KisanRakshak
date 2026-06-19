package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"sync"
	"sync/atomic"
	"syscall"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/joho/godotenv"
	"github.com/kisanrakshak/ingest/internal/db"
	"github.com/kisanrakshak/ingest/internal/fetcher"
	"github.com/kisanrakshak/ingest/internal/scheduler"
	"github.com/kisanrakshak/ingest/internal/ws"
)

type job struct {
	typ     string
	payload map[string]string
}

type pipeline struct {
	jobs      chan job
	workers   int
	store     *db.Store
	agMarknet *fetcher.AgMarknetFetcher
	imd       *fetcher.IMDFetcher
	nasa      *fetcher.NASADataFetcher
	indiaData *fetcher.IndiaDataFetcher
	ctx       context.Context
	cancel    context.CancelFunc
	wg        sync.WaitGroup
	started   time.Time
	processed atomic.Int64
	queued    atomic.Int64
	mu        sync.Mutex
	lastFetch map[string]time.Time
}

func newPipeline(
	workers int,
	store *db.Store,
	agMarknet *fetcher.AgMarknetFetcher,
	imd *fetcher.IMDFetcher,
	nasa *fetcher.NASADataFetcher,
	indiaData *fetcher.IndiaDataFetcher,
) *pipeline {
	ctx, cancel := context.WithCancel(context.Background())
	return &pipeline{
		jobs:      make(chan job, 100),
		workers:   workers,
		store:     store,
		agMarknet: agMarknet,
		imd:       imd,
		nasa:      nasa,
		indiaData: indiaData,
		ctx:       ctx,
		cancel:    cancel,
		started:   time.Now(),
		lastFetch: make(map[string]time.Time),
	}
}

func (p *pipeline) start() {
	for i := range p.workers {
		p.wg.Add(1)
		go p.worker(i)
	}
	slog.Info("pipeline started", "workers", p.workers)
}

func (p *pipeline) stop() {
	p.cancel()
	p.wg.Wait()
	slog.Info("pipeline stopped")
}

func (p *pipeline) Submit(typ string, payload map[string]string) {
	select {
	case p.jobs <- job{typ: typ, payload: payload}:
		p.queued.Add(1)
		slog.Info("job submitted", "type", typ)
	default:
		slog.Warn("job queue full, dropping job", "type", typ)
	}
}

func (p *pipeline) worker(id int) {
	defer p.wg.Done()
	slog.Debug("worker started", "id", id)
	for {
		select {
		case <-p.ctx.Done():
			slog.Debug("worker stopping", "id", id)
			return
		case j := <-p.jobs:
			p.queued.Add(-1)
			p.processed.Add(1)
			p.recordFetch(j.typ)
			p.executeJob(j)
		}
	}
}

func (p *pipeline) recordFetch(typ string) {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.lastFetch[typ] = time.Now()
}

func (p *pipeline) executeJob(j job) {
	slog.Info("executing job", "type", j.typ)
	switch j.typ {
	case "agmarknet":
		p.fetchAgMarknet()
	case "imd":
		p.fetchIMD()
	case "nasa":
		p.fetchNASA()
	case "cdi_recompute":
		p.recomputeCDI()
	default:
		slog.Warn("unknown job type", "type", j.typ)
	}
}

func (p *pipeline) fetchAgMarknet() {
	ctx, cancel := context.WithTimeout(p.ctx, 5*time.Minute)
	defer cancel()

	districts, err := p.store.GetDistricts(ctx)
	if err != nil {
		slog.Error("failed to get districts", "error", err)
		return
	}

	commodities := []string{"Cotton", "Soybean", "Tur/Toor Dal", "Onion", "Jowar"}
	for _, dist := range districts {
		for _, comm := range commodities {
			prices, err := p.agMarknet.FetchPrices(ctx, dist.ID, comm)
			if err != nil {
				slog.Error("agmarknet fetch failed",
					"district", dist.ID, "commodity", comm, "error", err)
				continue
			}
			if err := p.store.BatchInsertCropPrices(ctx, prices); err != nil {
				slog.Error("failed to insert crop prices",
					"district", dist.ID, "commodity", comm, "error", err)
				continue
			}
			slog.Info("agmarknet data ingested",
				"district", dist.ID, "commodity", comm, "records", len(prices))
		}
	}
}

func (p *pipeline) fetchIMD() {
	ctx, cancel := context.WithTimeout(p.ctx, 5*time.Minute)
	defer cancel()

	districts, err := p.store.GetDistricts(ctx)
	if err != nil {
		slog.Error("failed to get districts", "error", err)
		return
	}

	for _, dist := range districts {
		records, err := p.imd.FetchWeather(ctx, dist.ID)
		if err != nil {
			slog.Error("imd fetch failed", "district", dist.ID, "error", err)
			continue
		}
		if err := p.store.BatchInsertWeatherRecords(ctx, records); err != nil {
			slog.Error("failed to insert weather data",
				"district", dist.ID, "error", err)
			continue
		}
		slog.Info("imd data ingested",
			"district", dist.ID, "records", len(records))
	}
}

func (p *pipeline) fetchNASA() {
	ctx, cancel := context.WithTimeout(p.ctx, 10*time.Minute)
	defer cancel()

	districts, err := p.store.GetDistricts(ctx)
	if err != nil {
		slog.Error("failed to get districts", "error", err)
		return
	}

	for _, dist := range districts {
		records, err := p.nasa.FetchNDVI(ctx, dist.ID)
		if err != nil {
			slog.Error("nasa fetch failed", "district", dist.ID, "error", err)
			continue
		}
		if err := p.store.BatchInsertNDVIRecords(ctx, records); err != nil {
			slog.Error("failed to insert ndvi data",
				"district", dist.ID, "error", err)
			continue
		}
		slog.Info("nasa data ingested",
			"district", dist.ID, "records", len(records))
	}
}

func (p *pipeline) recomputeCDI() {
	ctx, cancel := context.WithTimeout(p.ctx, 10*time.Minute)
	defer cancel()

	mlURL := os.Getenv("CDI_SERVICE_URL")
	if mlURL == "" {
		mlURL = "http://localhost:8000/recompute"
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, mlURL, nil)
	if err != nil {
		slog.Error("failed to create CDI recompute request", "error", err)
		return
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		slog.Error("CDI recompute request failed", "url", mlURL, "error", err)
		return
	}
	defer resp.Body.Close()

	slog.Info("CDI recompute triggered",
		"url", mlURL, "status", resp.StatusCode)
}

func corsMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusOK)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (p *pipeline) healthHandler(w http.ResponseWriter, r *http.Request) {
	dbStatus := "ok"
	if err := p.store.Ping(r.Context()); err != nil {
		dbStatus = fmt.Sprintf("error: %s", err.Error())
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"status":   "ok",
		"database": dbStatus,
		"workers":  p.workers,
		"queued":   p.queued.Load(),
		"uptime":   time.Since(p.started).String(),
	})
}

func (p *pipeline) metricsHandler(w http.ResponseWriter, r *http.Request) {
	p.mu.Lock()
	lf := make(map[string]time.Time, len(p.lastFetch))
	for k, v := range p.lastFetch {
		lf[k] = v
	}
	p.mu.Unlock()

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"uptime_seconds": time.Since(p.started).Seconds(),
		"workers":        p.workers,
		"processed":      p.processed.Load(),
		"queued":         p.queued.Load(),
		"last_fetch":     lf,
	})
}

func (p *pipeline) triggerHandler(w http.ResponseWriter, r *http.Request) {
	pipelineName := chi.URLParam(r, "pipeline")
	valid := map[string]bool{
		"agmarknet":      true,
		"imd":            true,
		"nasa":           true,
		"cdi_recompute":  true,
	}
	if !valid[pipelineName] {
		http.Error(w, fmt.Sprintf("invalid pipeline: %s", pipelineName), http.StatusBadRequest)
		return
	}

	p.Submit(pipelineName, nil)
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusAccepted)
	json.NewEncoder(w).Encode(map[string]string{
		"status":   "accepted",
		"pipeline": pipelineName,
	})
}

func getEnv(key, fallback string) string {
	if val := os.Getenv(key); val != "" {
		return val
	}
	return fallback
}

func main() {
	godotenv.Load()

	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{
		Level: slog.LevelInfo,
	})))

	databaseURL := getEnv("DATABASE_URL", "postgres://localhost:5432/kisanrakshak?sslmode=disable")
	port := getEnv("PORT", "8080")

	ctx := context.Background()

	pool, err := db.InitDB(ctx, databaseURL)
	if err != nil {
		slog.Error("failed to initialize database", "error", err)
		os.Exit(1)
	}
	defer pool.Close()

	if err := db.RunMigrations(ctx, pool); err != nil {
		slog.Warn("migrations completed with errors", "error", err)
	}

	store := db.NewStore(pool)

	broadcaster := ws.New(pool)

	if err := store.MockDistricts(ctx); err != nil {
		slog.Error("failed to seed districts", "error", err)
		os.Exit(1)
	}

	agMarknet := fetcher.NewAgMarknetFetcher()
	imd := fetcher.NewIMDFetcher()
	nasa := fetcher.NewNASADataFetcher()
	indiaData := fetcher.NewIndiaDataFetcher()

	pipe := newPipeline(5, store, agMarknet, imd, nasa, indiaData)
	pipe.start()

	sched := scheduler.New(pipe)
	sched.Start()

	r := chi.NewRouter()
	r.Use(corsMiddleware)
	r.Use(middleware.RequestID)
	r.Use(middleware.RealIP)
	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)
	r.Use(middleware.Timeout(60 * time.Second))

	r.Get("/health", pipe.healthHandler)
	r.Get("/metrics", pipe.metricsHandler)
	r.Post("/ingest/trigger/{pipeline}", pipe.triggerHandler)
	broadcaster.RegisterRoutes(r)

	alertCtx, alertCancel := context.WithCancel(context.Background())
	go broadcaster.PollAlerts(alertCtx, 15*time.Second)

	srv := &http.Server{
		Addr:         ":" + port,
		Handler:      r,
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 15 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	go func() {
		slog.Info("HTTP server starting", "port", port)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			slog.Error("HTTP server error", "error", err)
			os.Exit(1)
		}
	}()

	slog.Info("KisanRakshak ingestion service started",
		"port", port, "workers", 5)

	sigCh := make(chan os.Signal, 1)
	signal.Notify(sigCh, syscall.SIGINT, syscall.SIGTERM)
	sig := <-sigCh
	slog.Info("shutdown signal received", "signal", sig.String())

	shutdownCtx, shutdownCancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer shutdownCancel()

	alertCancel()
	sched.Stop()
	pipe.stop()

	if err := srv.Shutdown(shutdownCtx); err != nil {
		slog.Error("HTTP server shutdown error", "error", err)
	}

	pool.Close()
	slog.Info("KisanRakshak ingestion service stopped")
}
