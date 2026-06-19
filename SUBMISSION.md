# KisanRakshak — Farmer Distress Early Warning System

## AI Final Project Submission

**Student Name:** Pranav Agarkar
**Project Name:** KisanRakshak
**Date:** June 2026
**GitHub Repository:** https://github.com/PranavAgarkar07/KisanRakshak

---

## 1. Selected SDG and Reason for Selection

### Selected SDG: SDG 2 — Zero Hunger (with alignment to SDG 3 — Good Health and Well-being)

**SDG 2 (Zero Hunger)** focuses on ending hunger, achieving food security, improving nutrition, and promoting sustainable agriculture. Target 2.3 specifically aims to double the agricultural productivity and incomes of small-scale food producers.

**SDG 3 (Good Health and Well-being)** aims to ensure healthy lives and promote well-being for all at all ages. Target 3.4 focuses on reducing premature mortality from non-communicable diseases through prevention and treatment, and promoting mental health.

**Why this issue is important:** The Vidarbha region in Maharashtra, India has witnessed over 60,000 farmer suicides in the past two decades — one of the highest rates in the world. The primary causes are debt distress, crop failure due to erratic rainfall, price volatility, and lack of timely intervention from authorities. These deaths are preventable if distress signals are detected early and the right authorities are alerted with actionable intelligence.

By building an early warning system that monitors agricultural distress indicators and generates automated alerts to District Collectors, Agriculture Officers, and mental health counselors, this project directly addresses both Zero Hunger (by preventing agricultural collapse) and Good Health (by preventing farmer suicides through early mental health intervention).

---

## 2. Problem Statement

### What is the problem?
Farmer distress in India, particularly in the Vidarbha region of Maharashtra, remains a severe humanitarian crisis. Despite government programs like PM-KISAN, PMFBY crop insurance, and the Tele-MANAS mental health helpline, there is **no integrated early warning system** that combines multiple distress indicators into a single, actionable risk score and notifies the right authorities in real time.

### Where does this problem exist?
The problem is concentrated in **10 districts of the Vidarbha region**: Yavatmal, Wardha, Buldhana, Washim, Hingoli, Akola, Parbhani, Nanded, Amravati, and Nagpur. Yavatmal alone accounts for the highest number of farmer suicides in the state.

### Who is affected?
- **Farmers and their families** — direct victims of debt cycles and crop failure
- **District administration** — lacks data-driven tools for preventive intervention
- **Agriculture officers** — cannot prioritize which blocks need urgent support
- **Mental health counselors** (DMHP, VISHRAM) — have no automated trigger for outreach
- **State government** — cannot allocate drought relief, loan moratoriums, or DBT transfers optimally without real-time risk data

### Why is it serious?
Farmer suicides represent the most extreme form of distress, but behind each suicide are thousands of farmers silently suffering from:
- Debt accumulation (average debt per farmer household in Vidarbha: ₹1.2 lakhs)
- Crop failure from rainfall variability (Vidarbha receives 40% less rainfall than state average)
- Collapsing farm gate prices (cotton, soybean prices fluctuate 30-50% year-on-year)
- Groundwater depletion (water tables dropping 1-3m annually)
- Lack of mental health support (only 0.75 psychiatrists per 100,000 population in rural Maharashtra)

### What could happen if it is not solved?
If unaddressed, the suicide rate will continue to rise, rural livelihoods will collapse, and India will fail to meet both SDG 2 (Zero Hunger) and SDG 3 (Good Health) targets. The economic cost of farmer distress — in lost agricultural output, debt waivers, and welfare spending — runs into thousands of crores annually.

---

## 3. Proposed Solution

### What is the project?
**KisanRakshak** is an AI-powered Farmer Distress Early Warning System that:
1. Computes a **Crop Distress Index (CDI)** for each district using 6 weighted features
2. Displays a **real-time color-coded heatmap** on an interactive map
3. Generates **auto-generated PDF distress reports** with SHAP explainability
4. Sends notifications to registered authorities (Collector, Agriculture Officer, DMHP Psychiatrist, Block Officer, KVK Scientist, NGO Coordinator)
5. Provides **history replay** via daily snapshots (1mo/3mo/6mo/custom date range)

### How does the system work?

The system uses a Django REST API backend (Python) with a React/TypeScript frontend:

1. **Data Ingestion:** 6 features are computed per district:
   - Price Volatility (25% weight)
   - Rainfall Deviation (25%)
   - NDVI Anomaly (15%)
   - Groundwater Depletion (10%)
   - Debt Exposure (15%)
   - Historical Base Rate (10%)

2. **CDI Engine:** An ensemble model (Random Forest + XGBoost + Logistic Regression) computes a 0-100 distress score. When no model is trained, a deterministic fallback formula is used.

3. **Alert Thresholds:**
   - Critical (CDI ≥ 70): Immediate notification with DBT transfer, loan moratorium, counselor dispatch
   - High (CDI 50-69): This-week outreach, scheme verification, MSP monitoring
   - Medium (CDI 30-49): Ongoing monitoring
   - Low (CDI < 30): Routine monitoring

4. **Notification Pipeline:** When CDI breaches threshold, a PDF report is automatically generated (WeasyPrint) with:
   - District details and risk breakdown
   - Feature contribution bar chart
   - 30-day CDI trend table
   - District rankings
   - Recommended actions (DBT transfer, loan moratorium, counselor dispatch, etc.)
   - Recipient list with contact details

5. **Dashboard:** An interactive Leaflet map shows all 10 districts color-coded by CDI score. Clicking a district shows detailed breakdown, SHAP analysis, and trend chart.

### Who will use the application?
- **District Collectors** — monitor distress levels in their jurisdiction
- **Chief Agriculture Officers** — identify districts needing price support
- **DMHP Psychiatrists** — trigger mental health outreach for high-risk areas
- **Block Development Officers** — coordinate local response
- **KVK Scientists** — provide technical agricultural support
- **NGO Coordinators** — mobilize community resources

---

## 4. Project Features

| Feature | Description |
|---------|-------------|
| **Interactive District Heatmap** | Leaflet map with 10 Vidarbha districts color-coded by CDI score (red=critical, orange=high, yellow=medium, green=low). Persistent name labels show district name + CDI score. |
| **District Detail Panel** | Click any district to see CDI score, alert level, trend, and SHAP feature breakdown with contribution weights. |
| **CDI Trend Chart** | 30-day historical CDI trend with realistic curves (random walk + weekly cycle + mean reversion). Three threshold reference lines (critical/high/medium). |
| **PDF Report Generation** | One-click generation of A4 PDF distress reports with risk breakdown bar chart, 30-day CDI trend table, feature metrics, top-10 rankings, and recommended actions. |
| **Notification History** | Filterable list of all generated notifications with status icons (sent/failed). Per-district color dots. Download PDF button. |
| **Authority Registry** | 66 seeded recipients across 6 designations per district + 6 state-level authorities. Each notification snapshots the recipient list at generation time. |
| **History Replay** | Daily snapshots of full dashboard state (rankings + alerts). Preset filters (1mo/3mo/6mo) + custom date range. Click a date to replay historical dashboard. |
| **Light/Dark Mode** | Full theme toggle with persistent preference. CSS override system for all components. |

---

## 5. Technology Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Frontend Framework** | React 18 + TypeScript | UI components and state management |
| **Build Tool** | Vite 5 | Fast dev server and production builds |
| **Maps** | Leaflet + react-leaflet | Interactive district heatmap |
| **Charts** | Recharts | CDI trend line charts |
| **Backend** | Django 5 + Django REST Framework | REST API for CDI computation and notifications |
| **ML Engine** | scikit-learn, XGBoost | Ensemble CDI prediction model |
| **Explainability** | SHAP | Feature contribution analysis |
| **PDF Generation** | WeasyPrint | Server-side PDF report rendering |
| **Database** | SQLite (dev) / PostgreSQL (prod) | Data persistence |
| **Data Ingestion** | Go 1.22 | Concurrent data fetcher with worker pool |
| **Version Control** | Git + GitHub | Source code management |

---

## 6. Project Screenshots

### 1. Dashboard — Main Map View
![Dashboard](public/screenshots/01-dashboard.png)
*The main dashboard shows the Leaflet map with all 10 Vidarbha districts color-coded by CDI score. The legend (bottom-right) explains the color mapping. The header shows the KisanRakshak logo, last updated timestamp, and live connection status.*

### 2. District Detail Panel
![District Detail](public/screenshots/02-district-detail.png)
*Clicking a district (e.g., Yavatmal) opens the detail panel on the right side showing: CDI score, alert level, trend direction, SHAP feature breakdown with contribution percentages, and a 30-day CDI trend chart with threshold lines.*

### 3. Notifications Tab
![Notifications](public/screenshots/03-notifications.png)
*The Notifications tab shows the send report panel (left) with a list of past notifications and their status (sent/failed). The right panel shows "Send Report" buttons for each high-CDI district.*

### 4. History Tab
![History](public/screenshots/04-history.png)
*The History tab shows date presets (1 Month, 3 Months, 6 Months, Custom) for filtering daily snapshots. The list shows all available snapshot dates. Select a date to replay the dashboard state.*

### 5. Snapshot Replay
![Snapshot Detail](public/screenshots/05-snapshot-detail.png)
*After selecting a snapshot date, the dashboard shows the rankings and alerts as they existed on that date. An amber "Viewing historical snapshot" banner appears with a "Back to Live" button.*

### 6. Final Dashboard (Full View)
![Dashboard Full](public/screenshots/06-dashboard-full.png)
*The complete dashboard with map, district detail panel with SHAP breakdown, and CDI trend chart — showing the full analytical capability of the system.*

### Sample PDF Report
![Sample PDF](public/screenshots/07-sample-report.pdf)
*A sample auto-generated PDF distress report for Yavatmal district. Includes report ID, CDI score, alert level, feature contribution bar chart, 30-day CDI trend table, feature metrics, top-10 rankings, recommended actions (DBT transfer, loan moratorium, counselor dispatch), and recipient list.*

---

## 7. Open Source Repository

The complete source code is available on GitHub:

**Repository:** https://github.com/PranavAgarkar07/KisanRakshak

### Repository Structure:
```
kisanrakshak/
├── dashboard/          # React app (Vite, TypeScript, Leaflet, Recharts)
│   ├── src/
│   │   ├── components/
│   │   │   ├── MapView/       # Leaflet district heatmap
│   │   │   ├── AlertPanel/    # Real-time alert list
│   │   │   ├── DistrictDetail/ # SHAP feature breakdown
│   │   │   ├── TrendChart/    # CDI trend line chart
│   │   │   ├── Notifications/ # Notification panel + detail
│   │   │   └── History/       # Snapshot replay + date picker
│   │   ├── hooks/            # useWebSocket, useNotifications
│   │   ├── api/              # API client with mock fallback
│   │   └── types/            # TypeScript interfaces
│   └── vite.config.ts
├── ml/                # Python ML service
│   ├── risk_engine/
│   │   ├── ml/               # CDI engine, features, ensemble model
│   │   ├── notifications/    # Notification app (models, views, PDF)
│   │   ├── models.py         # District, Alert, CDIScore models
│   │   └── views.py          # API endpoints
│   └── config/              # Django settings + URLs
├── ingest/            # Go ingestion service
└── scripts/           # Automation scripts
```

The repository includes:
- Complete source code for all 3 services (dashboard, ML API, Go ingest)
- Database migrations
- Requirements and dependencies
- README with setup instructions
- .gitignore for clean version control

---

## 8. Future Scope

### Short-term Improvements (3-6 months)

1. **Real Data Integration**
   - Connect to live AgMarknet API for real mandi prices
   - Integrate IMD weather API for accurate rainfall data
   - NASA MODIS satellite feed for real NDVI values
   - CGWB groundwater monitoring well data

2. **WhatsApp/SMS Integration**
   - Send PDF reports via WhatsApp Business API
   - SMS alerts for critical-level breaches
   - Two-way communication for acknowledgment

3. **Multi-language Support**
   - Marathi, Hindi translations for PDF reports
   - Regional language support in the dashboard
   - Bhashini API integration for real-time translation

### Medium-term Improvements (6-12 months)

4. **ML Model Training Pipeline**
   - Train the ensemble model on 10+ years of historical data
   - Automated feature engineering with temporal patterns
   - A/B testing framework for model improvements
   - Real-time model retraining with new data

5. **Block-level Granularity**
   - Expand from district to block/taluka level (approx. 150 blocks in Vidarbha)
   - Granular heatmap with more precise intervention targeting
   - Individual farmer risk scoring (with proper data privacy)

6. **Mobile Application**
   - React Native / Flutter app for field workers
   - Offline-first architecture for rural areas with poor connectivity
   - GPS-based data collection for ground-truth validation

### Long-term Vision (12-24 months)

7. **Predictive Analytics**
   - 30-day forward CDI prediction using LSTM/Transformer models
   - Early warning 2-3 months before peak distress season (Oct-Nov)
   - Climate change scenario modeling for long-term planning

8. **State-wide and National Scale**
   - Expand from 10 districts to all 36 districts of Maharashtra
   - National rollout across all major agricultural states
   - Integration with central government schemes (PM-KISAN, PMFBY, e-NAM)

9. **AI-powered Response Recommendation**
   - Automated suggestion of optimal intervention mix
   - Resource allocation optimization (counselors, funds, relief material)
   - Impact simulation for policy decisions

10. **Blockchain for Transparency**
    - Immutable audit trail of all notifications and responses
    - Smart contracts for automatic DBT release based on CDI triggers
    - Farmer identity management with privacy preservation

---

## Submission Checklist

| Requirement | Status |
|-------------|--------|
| Problem Statement | ✓ |
| Project Objective | ✓ |
| Solution Description | ✓ |
| Application Screenshots (6+ major features) | ✓ |
| Open Source Code Link | ✓ (https://github.com/PranavAgarkar07/KisanRakshak) |
| Future Scope | ✓ |
| SDG Selection and Reasoning | ✓ |
| Technology Stack | ✓ |

---

*Submitted for Artificial Intelligence Final Project — Build a Solution for a Sustainable Development Goal*
