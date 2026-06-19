package db

import (
	"context"
	"fmt"
	"log/slog"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/kisanrakshak/ingest/internal/model"
)

type Store struct {
	pool *pgxpool.Pool
}

type District struct {
	ID    string  `json:"id" db:"id"`
	Name  string  `json:"name" db:"name"`
	State string  `json:"state" db:"state"`
	Lat   float64 `json:"lat" db:"lat"`
	Lng   float64 `json:"lng" db:"lng"`
}

func InitDB(ctx context.Context, databaseURL string) (*pgxpool.Pool, error) {
	pool, err := pgxpool.New(ctx, databaseURL)
	if err != nil {
		return nil, fmt.Errorf("unable to create connection pool: %w", err)
	}
	if err := pool.Ping(ctx); err != nil {
		pool.Close()
		return nil, fmt.Errorf("unable to ping database: %w", err)
	}
	slog.Info("database connection pool established")
	return pool, nil
}

func NewStore(pool *pgxpool.Pool) *Store {
	return &Store{pool: pool}
}

func (s *Store) Ping(ctx context.Context) error {
	return s.pool.Ping(ctx)
}

func (s *Store) Pool() *pgxpool.Pool {
	return s.pool
}

func RunMigrations(ctx context.Context, pool *pgxpool.Pool) error {
	migrations := []string{
		`CREATE TABLE IF NOT EXISTS districts (
			id TEXT PRIMARY KEY,
			name TEXT NOT NULL,
			state TEXT NOT NULL DEFAULT 'Maharashtra',
			lat DOUBLE PRECISION,
			lng DOUBLE PRECISION
		)`,
		`CREATE TABLE IF NOT EXISTS crop_prices (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			district_id TEXT NOT NULL REFERENCES districts(id),
			commodity TEXT NOT NULL,
			variety TEXT NOT NULL DEFAULT '',
			modal_price DOUBLE PRECISION NOT NULL,
			min_price DOUBLE PRECISION NOT NULL,
			max_price DOUBLE PRECISION NOT NULL,
			arrivals DOUBLE PRECISION NOT NULL DEFAULT 0,
			date TIMESTAMPTZ NOT NULL
		)`,
		`CREATE TABLE IF NOT EXISTS weather_data (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			district_id TEXT NOT NULL REFERENCES districts(id),
			date TIMESTAMPTZ NOT NULL,
			rainfall_mm DOUBLE PRECISION NOT NULL DEFAULT 0,
			temp_max DOUBLE PRECISION NOT NULL DEFAULT 0,
			temp_min DOUBLE PRECISION NOT NULL DEFAULT 0,
			humidity DOUBLE PRECISION NOT NULL DEFAULT 0,
			warning TEXT NOT NULL DEFAULT ''
		)`,
		`CREATE TABLE IF NOT EXISTS ndvi_data (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			district_id TEXT NOT NULL REFERENCES districts(id),
			date TIMESTAMPTZ NOT NULL,
			ndvi DOUBLE PRECISION NOT NULL DEFAULT 0
		)`,
		`CREATE TABLE IF NOT EXISTS suicide_data (
			id UUID DEFAULT gen_random_uuid(),
			district_id TEXT NOT NULL REFERENCES districts(id),
			year INT NOT NULL,
			count INT NOT NULL DEFAULT 0,
			population INT NOT NULL DEFAULT 0,
			rate_per_1l DOUBLE PRECISION NOT NULL DEFAULT 0,
			PRIMARY KEY (id, year)
		) PARTITION BY RANGE (year)`,
		`CREATE TABLE IF NOT EXISTS cdi_scores (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			district_id TEXT NOT NULL REFERENCES districts(id),
			date TIMESTAMPTZ NOT NULL,
			cdi_score DOUBLE PRECISION NOT NULL DEFAULT 0,
			alert_level TEXT NOT NULL DEFAULT 'low',
			components_json JSONB NOT NULL DEFAULT '{}'
		)`,
		`CREATE TABLE IF NOT EXISTS alerts (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			district_id TEXT NOT NULL REFERENCES districts(id),
			cdi_score DOUBLE PRECISION NOT NULL DEFAULT 0,
			alert_level TEXT NOT NULL DEFAULT 'low',
			triggered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
			acknowledged BOOLEAN NOT NULL DEFAULT FALSE
		)`,
	}

	for _, m := range migrations {
		if _, err := pool.Exec(ctx, m); err != nil {
			return fmt.Errorf("migration failed: %w", err)
		}
	}

	hypertables := []struct {
		name string
		col  string
	}{
		{"crop_prices", "date"},
		{"weather_data", "date"},
		{"ndvi_data", "date"},
		{"cdi_scores", "date"},
	}
	for _, ht := range hypertables {
		_, err := pool.Exec(ctx,
			"SELECT create_hypertable($1, $2, if_not_exists => TRUE, migrate_data => TRUE)",
			ht.name, ht.col)
		if err != nil {
			slog.Warn("hypertable creation skipped (TimescaleDB may not be installed)",
				"table", ht.name, "error", err)
		}
	}

	_, err := pool.Exec(ctx, `
		DO $$
		DECLARE
			y int;
		BEGIN
			FOR y IN 2015..2025 LOOP
				EXECUTE format(
					'CREATE TABLE IF NOT EXISTS suicide_data_%s PARTITION OF suicide_data FOR VALUES FROM (%s) TO (%s)',
					y, y, y + 1
				);
			END LOOP;
		END $$`)
	if err != nil {
		slog.Warn("suicide_data partition creation skipped", "error", err)
	}

	indexes := []string{
		"CREATE INDEX IF NOT EXISTS idx_crop_prices_district_date ON crop_prices(district_id, date DESC)",
		"CREATE INDEX IF NOT EXISTS idx_weather_district_date ON weather_data(district_id, date DESC)",
		"CREATE INDEX IF NOT EXISTS idx_ndvi_district_date ON ndvi_data(district_id, date DESC)",
		"CREATE INDEX IF NOT EXISTS idx_suicide_district_year ON suicide_data(district_id, year DESC)",
		"CREATE INDEX IF NOT EXISTS idx_cdi_district_date ON cdi_scores(district_id, date DESC)",
		"CREATE INDEX IF NOT EXISTS idx_alerts_district ON alerts(district_id)",
		"CREATE INDEX IF NOT EXISTS idx_alerts_acknowledged ON alerts(acknowledged)",
	}
	for _, idx := range indexes {
		if _, err := pool.Exec(ctx, idx); err != nil {
			slog.Warn("index creation failed", "index", idx, "error", err)
		}
	}

	slog.Info("database migrations completed")
	return nil
}

func (s *Store) MockDistricts(ctx context.Context) error {
	type district struct {
		id   string
		name string
		lat  float64
		lng  float64
	}
	districts := []district{
		{"yavatmal", "Yavatmal", 20.3888, 78.1204},
		{"wardha", "Wardha", 20.7453, 78.6022},
		{"buldhana", "Buldhana", 20.5299, 76.1824},
		{"akola", "Akola", 20.7043, 77.0024},
		{"amravati", "Amravati", 20.9374, 77.7799},
		{"nagpur", "Nagpur", 21.1458, 79.0882},
		{"washim", "Washim", 20.1066, 77.1380},
		{"hingoli", "Hingoli", 19.7148, 77.1426},
		{"parbhani", "Parbhani", 19.2666, 76.7764},
		{"nanded", "Nanded", 19.1492, 77.3295},
	}

	for _, d := range districts {
		_, err := s.pool.Exec(ctx,
			`INSERT INTO districts (id, name, state, lat, lng)
			 VALUES ($1, $2, 'Maharashtra', $3, $4)
			 ON CONFLICT (id) DO NOTHING`,
			d.id, d.name, d.lat, d.lng)
		if err != nil {
			return fmt.Errorf("insert district %s: %w", d.id, err)
		}
	}
	slog.Info("seeded mock districts", "count", len(districts))
	return nil
}

func (s *Store) GetDistricts(ctx context.Context) ([]District, error) {
	rows, err := s.pool.Query(ctx, "SELECT id, name, state, lat, lng FROM districts ORDER BY name")
	if err != nil {
		return nil, fmt.Errorf("query districts: %w", err)
	}
	defer rows.Close()

	var districts []District
	for rows.Next() {
		var d District
		if err := rows.Scan(&d.ID, &d.Name, &d.State, &d.Lat, &d.Lng); err != nil {
			return nil, fmt.Errorf("scan district: %w", err)
		}
		districts = append(districts, d)
	}
	return districts, rows.Err()
}

func (s *Store) InsertCropPrice(ctx context.Context, p model.CropPrice) error {
	_, err := s.pool.Exec(ctx,
		`INSERT INTO crop_prices (district_id, commodity, variety, modal_price, min_price, max_price, arrivals, date)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
		p.DistrictID, p.Commodity, p.Variety, p.ModalPrice, p.MinPrice, p.MaxPrice, p.Arrivals, p.Date)
	return err
}

func (s *Store) BatchInsertCropPrices(ctx context.Context, prices []model.CropPrice) error {
	batch := &pgx.Batch{}
	for _, p := range prices {
		batch.Queue(
			`INSERT INTO crop_prices (district_id, commodity, variety, modal_price, min_price, max_price, arrivals, date)
			 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
			p.DistrictID, p.Commodity, p.Variety, p.ModalPrice, p.MinPrice, p.MaxPrice, p.Arrivals, p.Date)
	}
	br := s.pool.SendBatch(ctx, batch)
	defer br.Close()
	for range prices {
		if _, err := br.Exec(); err != nil {
			return fmt.Errorf("batch insert crop price: %w", err)
		}
	}
	return nil
}

func (s *Store) InsertWeatherRecord(ctx context.Context, w model.WeatherRecord) error {
	_, err := s.pool.Exec(ctx,
		`INSERT INTO weather_data (district_id, date, rainfall_mm, temp_max, temp_min, humidity, warning)
		 VALUES ($1, $2, $3, $4, $5, $6, $7)`,
		w.DistrictID, w.Date, w.RainfallMM, w.TempMax, w.TempMin, w.Humidity, w.Warning)
	return err
}

func (s *Store) BatchInsertWeatherRecords(ctx context.Context, records []model.WeatherRecord) error {
	batch := &pgx.Batch{}
	for _, w := range records {
		batch.Queue(
			`INSERT INTO weather_data (district_id, date, rainfall_mm, temp_max, temp_min, humidity, warning)
			 VALUES ($1, $2, $3, $4, $5, $6, $7)`,
			w.DistrictID, w.Date, w.RainfallMM, w.TempMax, w.TempMin, w.Humidity, w.Warning)
	}
	br := s.pool.SendBatch(ctx, batch)
	defer br.Close()
	for range records {
		if _, err := br.Exec(); err != nil {
			return fmt.Errorf("batch insert weather: %w", err)
		}
	}
	return nil
}

func (s *Store) InsertNDVIRecord(ctx context.Context, n model.NDVIRecord) error {
	_, err := s.pool.Exec(ctx,
		`INSERT INTO ndvi_data (district_id, date, ndvi)
		 VALUES ($1, $2, $3)`,
		n.DistrictID, n.Date, n.NDVI)
	return err
}

func (s *Store) BatchInsertNDVIRecords(ctx context.Context, records []model.NDVIRecord) error {
	batch := &pgx.Batch{}
	for _, n := range records {
		batch.Queue(
			`INSERT INTO ndvi_data (district_id, date, ndvi)
			 VALUES ($1, $2, $3)`,
			n.DistrictID, n.Date, n.NDVI)
	}
	br := s.pool.SendBatch(ctx, batch)
	defer br.Close()
	for range records {
		if _, err := br.Exec(); err != nil {
			return fmt.Errorf("batch insert ndvi: %w", err)
		}
	}
	return nil
}

func (s *Store) InsertSuicideRecord(ctx context.Context, r model.SuicideRecord) error {
	_, err := s.pool.Exec(ctx,
		`INSERT INTO suicide_data (district_id, year, count, population, rate_per_1l)
		 VALUES ($1, $2, $3, $4, $5)`,
		r.DistrictID, r.Year, r.Count, r.Population, r.RatePer1L)
	return err
}

func (s *Store) InsertCDIRecord(ctx context.Context, c model.CDIRecord) error {
	_, err := s.pool.Exec(ctx,
		`INSERT INTO cdi_scores (district_id, date, cdi_score, alert_level, components_json)
		 VALUES ($1, $2, $3, $4, $5)`,
		c.DistrictID, c.Date, c.CDIScore, c.AlertLevel, c.ComponentsJSON)
	return err
}

func (s *Store) InsertAlert(ctx context.Context, a model.AlertRecord) error {
	_, err := s.pool.Exec(ctx,
		`INSERT INTO alerts (district_id, cdi_score, alert_level, triggered_at, acknowledged)
		 VALUES ($1, $2, $3, $4, $5)`,
		a.DistrictID, a.CDIScore, a.AlertLevel, a.TriggeredAt, a.Acknowledged)
	return err
}
