package fetcher

import (
	"encoding/json"
	"fmt"
	"math"
	"net/http"
	"os"
	"time"
)

type IndiaDataFetcher struct {
	client  *http.Client
	baseURL string
	mock    bool
}

func NewIndiaDataFetcher() *IndiaDataFetcher {
	return &IndiaDataFetcher{
		client:  &http.Client{Timeout: 30 * time.Second},
		baseURL: "https://api.data.gov.in",
		mock:    os.Getenv("MOCK_DATA") == "true",
	}
}

func (f *IndiaDataFetcher) FetchLoanDefaults(districtID string) (float64, error) {
	if f.mock {
		return f.mockLoanDefaults(districtID), nil
	}
	return f.realFetchLoanDefaults(districtID)
}

func (f *IndiaDataFetcher) FetchGroundwater(districtID string) (float64, error) {
	if f.mock {
		return f.mockGroundwater(districtID), nil
	}
	return f.realFetchGroundwater(districtID)
}

func (f *IndiaDataFetcher) realFetchLoanDefaults(districtID string) (float64, error) {
	url := fmt.Sprintf("%s/loan-defaults/%s", f.baseURL, districtID)
	resp, err := f.client.Get(url)
	if err != nil {
		return 0, fmt.Errorf("india data portal loan request failed for %s: %w", districtID, err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return 0, fmt.Errorf("india data portal returned status %d for %s", resp.StatusCode, districtID)
	}

	var result struct {
		DefaultRate float64 `json:"default_rate"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return 0, fmt.Errorf("decode loan defaults response: %w", err)
	}
	return result.DefaultRate, nil
}

func (f *IndiaDataFetcher) realFetchGroundwater(districtID string) (float64, error) {
	url := fmt.Sprintf("%s/groundwater/%s", f.baseURL, districtID)
	resp, err := f.client.Get(url)
	if err != nil {
		return 0, fmt.Errorf("india data portal groundwater request failed for %s: %w", districtID, err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return 0, fmt.Errorf("india data portal returned status %d for %s", resp.StatusCode, districtID)
	}

	var result struct {
		Depth float64 `json:"depth_m"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return 0, fmt.Errorf("decode groundwater response: %w", err)
	}
	return result.Depth, nil
}

func (f *IndiaDataFetcher) mockLoanDefaults(districtID string) float64 {
	rng := seededRand(districtID + ":loan")
	return math.Round((2+rng.Float64()*13)*100) / 100
}

func (f *IndiaDataFetcher) mockGroundwater(districtID string) float64 {
	rng := seededRand(districtID + ":gw")
	return math.Round((5+rng.Float64()*25)*100) / 100
}
