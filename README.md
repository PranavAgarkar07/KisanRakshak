# KisanRakshak — Farmer Distress Early Warning System

## SDG Alignment
- **SDG 2: Zero Hunger** — Prevents farmer distress by enabling early intervention
- **SDG 3: Good Health and Well-being** — Reduces farmer suicides through mental health alerts

## Problem
Farmer distress in Vidarbha, Maharashtra leads to debt cycles, crop failures, and rising suicide rates. Authorities lack a real-time system to identify at-risk districts and deploy preventive measures.

## Solution
An AI-powered early warning system that:
- Computes a **Crop Distress Index (CDI)** using 6 features (price volatility, rainfall, NDVI, groundwater, debt, historical base rate)
- Generates **PDF distress reports** with SHAP explainability for authorities
- Displays a **real-time heatmap** of all 10 Vidarbha districts
- Provides **history replay** via daily snapshots

## Tech Stack
| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Vite, TypeScript, Leaflet, Recharts |
| Backend (ML) | Django 5, DRF, scikit-learn, XGBoost, SHAP |
| Ingestion | Go 1.22 (worker pool, cron, WebSocket) |
| Database | PostgreSQL / SQLite |
| PDF | WeasyPrint |

## Architecture

### Three-Tier Architecture

```
┌─────────────────────────────────────────────────────────────┐
│               PRESENTATION TIER (Port 3000)                 │
│                  React + Vite + TypeScript                   │
│  ┌─────────┐  ┌─────────────┐  ┌──────────┐  ┌──────────┐ │
│  │ MapView │  │DistrictDetail│  │ AlertPanel│  │CDITrend  │ │
│  │(Leaflet)│  │(SHAP bar)   │  │(Realtime) │  │(Recharts)│ │
│  └────┬────┘  └──────┬──────┘  └─────┬────┘  └─────┬────┘ │
│  ┌────┴────┐  ┌──────┴──────┐  ┌─────┴────┐  ┌─────┴────┐ │
│  │Notifs   │  │History      │  │Header    │  │Layout    │ │
│  │(PDF mgmt)│  │(Snapshot   │  │(logo, WS)│  │(tabs,    │ │
│  │         │  │ replay)    │  │          │  │ themes)  │ │
│  └─────────┘  └────────────┘  └──────────┘  └──────────┘ │
│              ▲                               ▲            │
└──────────────┼───────────────────────────────┼────────────┘
               │ REST API (/api/v1/*)          │ WebSocket
               ▼                               ▼
┌─────────────────────────────────────────────────────────────┐
│              APPLICATION TIER (Port 8000)                   │
│                  Django 5 + DRF + scikit-learn               │
│  ┌──────────────┐  ┌────────────────┐  ┌──────────────────┐│
│  │  CDI Engine  │  │ Notification   │  │  Snapshot Engine ││
│  │  RF+XGB+LR   │  │ System         │  │  (daily state)   ││
│  ├──────────────┤  ├────────────────┤  ├──────────────────┤│
│  │  SHAP        │  │  PDF Generator │  │  API Endpoints   ││
│  │  Explainer   │  │  (WeasyPrint)  │  │  (7 endpoints)   ││
│  └──────┬───────┘  └──────┬─────────┘  └────────┬─────────┘│
└─────────┼─────────────────┼──────────────────────┼──────────┘
          │ ORM             │                      │
          ▼                 ▼                      ▼
┌─────────────────────────────────────────────────────────────┐
│                 DATA TIER (Port 5432 / 8080)                 │
│          PostgreSQL / SQLite + Go Ingest Service             │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌─────────────┐ │
│  │CDIRecords│  │ Alerts   │  │CDISnapshot│  │Notification │ │
│  │(CDI per  │  │ (alert   │  │(daily JSON│  │+ Recipient  │ │
│  │ district)│  │  history)│  │ snapshots)│  │ (PDF+contacts││
│  └──────────┘  └──────────┘  └──────────┘  └─────────────┘ │
│  ┌─────────────────────────────────────────────────────────┐│
│  │  Go Ingest Service (Port 8080)                          ││
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐               ││
│  │  │WorkerPool│ │Cron      │ │Fetchers  │               ││
│  │  │(5 gorout)│ │(6h/24h) │ │(AgMarknet│               ││
│  │  └──────────┘ └──────────┘ │ IMD NASA)│               ││
│  │                            └──────────┘               ││
│  └─────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
```

### Data Flow

1. **Data Ingestion** — Go service fetches govt APIs (AgMarknet, IMD, NASA) via 5-goroutine worker pool on cron schedule
2. **CDI Computation** — Django ML API fetches metrics, runs ensemble model, computes SHAP values, stores CDIRecords
3. **Dashboard Visualization** — React polls REST API, renders Leaflet heatmap, displays SHAP breakdown
4. **Notification Pipeline** — Click "Send" → Django renders A4 PDF via WeasyPrint → saves to MEDIA_ROOT → creates Notification record
5. **History Snapshots** — Daily snapshots serialize full CDI + alerts state → stored in CDISnapshot → replay any date
6. **Real-time Alerts** — Go polls every 15s → WebSocket push → Dashboard AlertPanel updates live

### Dual-Stack Design

| Concern | Go (ingest/) | Python (ml/) |
|---------|-------------|--------------|
| Data Fetching | 5 goroutines, 15s polling | N/A |
| ML / AI | N/A | scikit-learn, XGBoost, SHAP |
| PDF Generation | N/A | WeasyPrint (Django template) |
| Concurrency | Native goroutines + channels | Celery (optional) |
| Scheduling | Cron (native Go) | APScheduler / Celery Beat |

## Quick Start
```bash
# ML API
cd ml
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver 0.0.0.0:8000 --noreload

# Dashboard
cd dashboard
npm install
npm run dev
```

## API Endpoints
- `GET /api/v1/cdi/rankings` — All districts ranked by CDI
- `GET /api/v1/notifications` — List notification history
- `POST /api/v1/notifications/generate` — Generate distress PDF
- `GET /api/v1/snapshots` — List history snapshots
- `POST /api/v1/snapshots/generate` — Create daily snapshot

## Submission
This project was built as the **Artificial Intelligence Final Project** for the course *Build a Solution for a Sustainable Development Goal (SDG)*.
