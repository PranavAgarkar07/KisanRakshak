package fetcher

import (
	"context"
	"encoding/json"
	"fmt"
	"math"
	"net/http"
	"os"
	"time"

	"github.com/kisanrakshak/ingest/internal/model"
)

type IMDFetcher struct {
	client *http.Client
	apiKey string
	baseURL string
	mock   bool
}

type imdResponse struct {
	Data []struct {
		Date      string  `json:"date"`
		Rainfall  float64 `json:"rainfall_mm"`
		TempMax   float64 `json:"temp_max"`
		TempMin   float64 `json:"temp_min"`
		Humidity  float64 `json:"humidity"`
		Warning   string  `json:"warning"`
	} `json:"data"`
}

func NewIMDFetcher() *IMDFetcher {
	return &IMDFetcher{
		client:  &http.Client{Timeout: 30 * time.Second},
		baseURL: "https://api.imd.gov.in/api/v1/forecast/daily",
		apiKey:  os.Getenv("IMD_API_KEY"),
		mock:    os.Getenv("MOCK_DATA") == "true",
	}
}

func (f *IMDFetcher) FetchWeather(ctx context.Context, districtID string) ([]model.WeatherRecord, error) {
	if f.mock {
		return f.mockWeather(districtID)
	}
	return f.realFetch(ctx, districtID)
}

func (f *IMDFetcher) realFetch(ctx context.Context, districtID string) ([]model.WeatherRecord, error) {
	url := fmt.Sprintf("%s/%s", f.baseURL, districtID)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return nil, fmt.Errorf("create imd request: %w", err)
	}
	req.Header.Set("Authorization", "Bearer "+f.apiKey)

	resp, err := f.client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("imd request failed for %s: %w", districtID, err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("imd returned status %d for %s", resp.StatusCode, districtID)
	}

	var apiResp imdResponse
	if err := json.NewDecoder(resp.Body).Decode(&apiResp); err != nil {
		return nil, fmt.Errorf("decode imd response: %w", err)
	}

	var records []model.WeatherRecord
	for _, d := range apiResp.Data {
		t, err := time.Parse("2006-01-02", d.Date)
		if err != nil {
			continue
		}
		records = append(records, model.WeatherRecord{
			DistrictID: districtID,
			Date:       t,
			RainfallMM: d.Rainfall,
			TempMax:    d.TempMax,
			TempMin:    d.TempMin,
			Humidity:   d.Humidity,
			Warning:    d.Warning,
		})
	}
	if len(records) == 0 {
		return nil, fmt.Errorf("no weather data returned for %s", districtID)
	}
	return records, nil
}

func (f *IMDFetcher) mockWeather(districtID string) ([]model.WeatherRecord, error) {
	rng := seededRand(districtID + ":imd")
	now := time.Now().Truncate(24 * time.Hour)
	warnings := []string{"", "", "", "Heat wave warning", "Heavy rainfall warning", "Thunderstorm alert"}
	var records []model.WeatherRecord

	for i := 0; i < 30; i++ {
		date := now.AddDate(0, 0, -i)
		month := date.Month()

		var rainfall float64
		if month >= 6 && month <= 9 {
			rainfall = rng.Float64() * 80
		} else {
			rainfall = rng.Float64() * 15
		}

		tempMax := 25 + rng.Float64()*17
		tempMin := 18 + rng.Float64()*10
		humidity := 30 + rng.Float64()*60

		var warning string
		if rng.Float64() < 0.1 {
			warning = warnings[rng.Intn(len(warnings))]
		}

		records = append(records, model.WeatherRecord{
			DistrictID: districtID,
			Date:       date,
			RainfallMM: math.Round(rainfall*100) / 100,
			TempMax:    math.Round(tempMax*100) / 100,
			TempMin:    math.Round(tempMin*100) / 100,
			Humidity:   math.Round(humidity*100) / 100,
			Warning:    warning,
		})
	}
	return records, nil
}
