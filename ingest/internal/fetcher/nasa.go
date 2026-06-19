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

type NASADataFetcher struct {
	client  *http.Client
	baseURL string
	token   string
	mock    bool
}

type nasaResponse struct {
	Data []struct {
		Date string  `json:"date"`
		NDVI float64 `json:"ndvi"`
	} `json:"data"`
}

func NewNASADataFetcher() *NASADataFetcher {
	return &NASADataFetcher{
		client:  &http.Client{Timeout: 60 * time.Second},
		baseURL: "https://earthdata.nasa.gov/api/v1",
		token:   os.Getenv("NASA_EARTHDATA_TOKEN"),
		mock:    os.Getenv("MOCK_DATA") == "true",
	}
}

func (f *NASADataFetcher) FetchNDVI(ctx context.Context, districtID string) ([]model.NDVIRecord, error) {
	if f.mock {
		return f.mockNDVI(districtID)
	}
	return f.realFetch(ctx, districtID)
}

func (f *NASADataFetcher) realFetch(ctx context.Context, districtID string) ([]model.NDVIRecord, error) {
	url := fmt.Sprintf("%s/ndvi/%s", f.baseURL, districtID)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return nil, fmt.Errorf("create nasa request: %w", err)
	}
	req.Header.Set("Authorization", "Bearer "+f.token)

	resp, err := f.client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("nasa request failed for %s: %w", districtID, err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("nasa returned status %d for %s", resp.StatusCode, districtID)
	}

	var apiResp nasaResponse
	if err := json.NewDecoder(resp.Body).Decode(&apiResp); err != nil {
		return nil, fmt.Errorf("decode nasa response: %w", err)
	}

	var records []model.NDVIRecord
	for _, d := range apiResp.Data {
		t, err := time.Parse("2006-01-02", d.Date)
		if err != nil {
			continue
		}
		records = append(records, model.NDVIRecord{
			DistrictID: districtID,
			Date:       t,
			NDVI:       d.NDVI,
		})
	}
	if len(records) == 0 {
		return nil, fmt.Errorf("no ndvi data returned for %s", districtID)
	}
	return records, nil
}

func (f *NASADataFetcher) mockNDVI(districtID string) ([]model.NDVIRecord, error) {
	rng := seededRand(districtID + ":nasa")
	now := time.Now().Truncate(24 * time.Hour)
	var records []model.NDVIRecord

	for i := 0; i < 30; i++ {
		date := now.AddDate(0, 0, -i)
		month := date.Month()

		var base float64
		switch {
		case month >= 7 && month <= 10:
			base = 0.5
		case month >= 11 && month <= 2:
			base = 0.3
		default:
			base = 0.25
		}

		ndvi := base + rng.Float64()*0.3
		if ndvi > 0.8 {
			ndvi = 0.8
		}
		if ndvi < 0.2 {
			ndvi = 0.2
		}

		records = append(records, model.NDVIRecord{
			DistrictID: districtID,
			Date:       date,
			NDVI:       math.Round(ndvi*1000) / 1000,
		})
	}
	return records, nil
}
