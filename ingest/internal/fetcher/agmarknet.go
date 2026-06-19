package fetcher

import (
	"context"
	"encoding/json"
	"fmt"
	"hash/fnv"
	"math"
	"math/rand"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/kisanrakshak/ingest/internal/model"
)

type commoditySpec struct {
	Name     string
	Variety  string
	Modal    float64
	CV       float64
	Volatile bool
}

var topCommodities = []commoditySpec{
	{Name: "Cotton", Variety: "Medium", Modal: 5500, CV: 0.30},
	{Name: "Soybean", Variety: "Yellow", Modal: 4000, CV: 0.15},
	{Name: "Tur/Toor Dal", Variety: "Pigeon Pea", Modal: 6500, CV: 0.20},
	{Name: "Onion", Variety: "Red", Modal: 2000, CV: 0.40, Volatile: true},
	{Name: "Jowar", Variety: "Maldandi", Modal: 2500, CV: 0.15},
}

type AgMarknetFetcher struct {
	client  *http.Client
	baseURL string
	mock    bool
}

type agmarknetResponse struct {
	Data []struct {
		Commodity   string  `json:"commodity"`
		Variety     string  `json:"variety"`
		ModalPrice  float64 `json:"modal_price"`
		MinPrice    float64 `json:"min_price"`
		MaxPrice    float64 `json:"max_price"`
		Arrivals    float64 `json:"arrivals"`
		Market      string  `json:"market"`
		ArrivalDate string  `json:"arrival_date"`
	} `json:"data"`
}

func NewAgMarknetFetcher() *AgMarknetFetcher {
	return &AgMarknetFetcher{
		client:  &http.Client{Timeout: 30 * time.Second},
		baseURL: "https://agmarknet.gov.in",
		mock:    os.Getenv("MOCK_DATA") == "true",
	}
}

func (f *AgMarknetFetcher) FetchPrices(ctx context.Context, districtID, commodity string) ([]model.CropPrice, error) {
	if f.mock {
		return f.mockPrices(districtID, commodity)
	}
	return f.realFetch(ctx, districtID, commodity)
}

func (f *AgMarknetFetcher) realFetch(ctx context.Context, districtID, commodity string) ([]model.CropPrice, error) {
	body := fmt.Sprintf("__VIEWSTATE=&__VIEWSTATEGENERATOR=&ctl00$cphBody$txtCommodity=%s&ctl00$cphBody$btnSearch=Search", commodity)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost,
		f.baseURL+"/SearchCmmMkt.aspx",
		strings.NewReader(body))
	if err != nil {
		return nil, fmt.Errorf("create request: %w", err)
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	resp, err := f.client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("agmarknet request failed for %s/%s: %w", districtID, commodity, err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("agmarknet returned status %d for %s/%s", resp.StatusCode, districtID, commodity)
	}

	var apiResp agmarknetResponse
	if err := json.NewDecoder(resp.Body).Decode(&apiResp); err != nil {
		return nil, fmt.Errorf("decode agmarknet response: %w", err)
	}

	var prices []model.CropPrice
	for _, d := range apiResp.Data {
		t, err := time.Parse("2006-01-02", d.ArrivalDate)
		if err != nil {
			continue
		}
		prices = append(prices, model.CropPrice{
			DistrictID: districtID,
			Commodity:  d.Commodity,
			Variety:    d.Variety,
			ModalPrice: d.ModalPrice,
			MinPrice:   d.MinPrice,
			MaxPrice:   d.MaxPrice,
			Arrivals:   d.Arrivals,
			Date:       t,
		})
	}
	if len(prices) == 0 {
		return nil, fmt.Errorf("no prices returned for %s/%s", districtID, commodity)
	}
	return prices, nil
}

func (f *AgMarknetFetcher) mockPrices(districtID, commodity string) ([]model.CropPrice, error) {
	var spec *commoditySpec
	for i := range topCommodities {
		if topCommodities[i].Name == commodity || commodity == "" {
			spec = &topCommodities[i]
			break
		}
	}
	if spec == nil {
		spec = &commoditySpec{Name: commodity, Variety: "Generic", Modal: 3000, CV: 0.20}
	}

	rng := seededRand(districtID + ":agmarknet:" + spec.Name)
	now := time.Now().Truncate(24 * time.Hour)
	var prices []model.CropPrice

	for i := 0; i < 30; i++ {
		date := now.AddDate(0, 0, -i)
		stddev := spec.Modal * spec.CV
		vol := rng.NormFloat64() * stddev
		if spec.Volatile {
			vol += rng.NormFloat64() * stddev * 0.5
		}
		modal := spec.Modal + vol
		if modal < 0 {
			modal = spec.Modal * 0.5
		}

		modalR := math.Round(modal*100) / 100
		minPrice := math.Round(modal*(0.7+rng.Float64()*0.1)*100) / 100
		maxPrice := math.Round(modal*(1.1+rng.Float64()*0.2)*100) / 100
		arrivals := math.Round((100 + rng.Float64()*900) * 100) / 100

		prices = append(prices, model.CropPrice{
			DistrictID: districtID,
			Commodity:  spec.Name,
			Variety:    spec.Variety,
			ModalPrice: modalR,
			MinPrice:   minPrice,
			MaxPrice:   maxPrice,
			Arrivals:   arrivals,
			Date:       date,
		})
	}
	return prices, nil
}

func seededRand(seed string) *rand.Rand {
	h := fnv.New32a()
	h.Write([]byte(seed))
	return rand.New(rand.NewSource(int64(h.Sum32())))
}
