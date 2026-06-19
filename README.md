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
```
dashboard/    → React app (Vite, TypeScript, Leaflet)
ingest/       → Go ingestion service (worker pool)
ml/           → Django ML API (CDI engine, notification system)
scripts/      → run.sh, verify.sh
```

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
