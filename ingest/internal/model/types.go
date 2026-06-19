package model

import "time"

type CropPrice struct {
	ID         string    `json:"id" db:"id"`
	DistrictID string    `json:"district_id" db:"district_id"`
	Commodity  string    `json:"commodity" db:"commodity"`
	Variety    string    `json:"variety" db:"variety"`
	ModalPrice float64   `json:"modal_price" db:"modal_price"`
	MinPrice   float64   `json:"min_price" db:"min_price"`
	MaxPrice   float64   `json:"max_price" db:"max_price"`
	Arrivals   float64   `json:"arrivals" db:"arrivals"`
	Date       time.Time `json:"date" db:"date"`
}

type WeatherRecord struct {
	ID         string    `json:"id" db:"id"`
	DistrictID string    `json:"district_id" db:"district_id"`
	Date       time.Time `json:"date" db:"date"`
	RainfallMM float64   `json:"rainfall_mm" db:"rainfall_mm"`
	TempMax    float64   `json:"temp_max" db:"temp_max"`
	TempMin    float64   `json:"temp_min" db:"temp_min"`
	Humidity   float64   `json:"humidity" db:"humidity"`
	Warning    string    `json:"warning" db:"warning"`
}

type NDVIRecord struct {
	ID         string    `json:"id" db:"id"`
	DistrictID string    `json:"district_id" db:"district_id"`
	Date       time.Time `json:"date" db:"date"`
	NDVI       float64   `json:"ndvi" db:"ndvi"`
}

type SuicideRecord struct {
	ID         string  `json:"id" db:"id"`
	DistrictID string  `json:"district_id" db:"district_id"`
	Year       int     `json:"year" db:"year"`
	Count      int     `json:"count" db:"count"`
	Population int     `json:"population" db:"population"`
	RatePer1L  float64 `json:"rate_per_1l" db:"rate_per_1l"`
}

type CDIRecord struct {
	ID             string    `json:"id" db:"id"`
	DistrictID     string    `json:"district_id" db:"district_id"`
	Date           time.Time `json:"date" db:"date"`
	CDIScore       float64   `json:"cdi_score" db:"cdi_score"`
	AlertLevel     string    `json:"alert_level" db:"alert_level"`
	ComponentsJSON string    `json:"components_json" db:"components_json"`
}

type AlertRecord struct {
	ID           string    `json:"id" db:"id"`
	DistrictID   string    `json:"district_id" db:"district_id"`
	CDIScore     float64   `json:"cdi_score" db:"cdi_score"`
	AlertLevel   string    `json:"alert_level" db:"alert_level"`
	TriggeredAt  time.Time `json:"triggered_at" db:"triggered_at"`
	Acknowledged bool      `json:"acknowledged" db:"acknowledged"`
}
