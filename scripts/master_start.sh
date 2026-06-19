#!/usr/bin/env bash
set -euo pipefail

BOLD='\033[1m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
CYAN='\033[0;36m'
NC='\033[0m'

ROOT="$(cd "$(dirname "$0")/.." && pwd)"

info()  { echo -e "${CYAN}${BOLD}[INFO]${NC}  $*"; }
ok()    { echo -e "${GREEN}${BOLD}[OK]${NC}    $*"; }
warn()  { echo -e "${YELLOW}${BOLD}[WARN]${NC}  $*"; }
fail()  { echo -e "${RED}${BOLD}[FAIL]${NC}  $*"; exit 1; }

ML_PID=""
DASHBOARD_PID=""
INGEST_PID=""

cleanup() {
    echo ""
    info "Shutting down KisanRakshak..."
    kill "$INGEST_PID" 2>/dev/null || true
    kill "$ML_PID" 2>/dev/null || true
    kill "$DASHBOARD_PID" 2>/dev/null || true
    wait "$INGEST_PID" 2>/dev/null || true
    wait "$ML_PID" 2>/dev/null || true
    wait "$DASHBOARD_PID" 2>/dev/null || true
    ok "All services stopped."
}
trap cleanup EXIT INT TERM

check_prereqs() {
    info "Checking prerequisites..."
    command -v python3 >/dev/null 2>&1 || fail "python3 not found"
    command -v node >/dev/null 2>&1 || fail "node not found"
    command -v npm >/dev/null 2>&1 || fail "npm not found"
    python3 -c "import django; print(django.__version__)" >/dev/null 2>&1 || warn "Django not installed — run: cd ml && pip install -r requirements.txt"
    ok "Prerequisites met"
}

start_ml_api() {
    info "Starting ML API (Django) on port 8000..."
    cd "$ROOT/ml"
    if [ ! -f manage.py ]; then
        fail "manage.py not found in ml/"
    fi

    source_maybe=""
    if [ -d .venv ]; then
        source_maybe="source .venv/bin/activate && "
    elif [ -d venv ]; then
        source_maybe="source venv/bin/activate && "
    fi

    DATABASE_URL="sqlite:///db.sqlite3" \
    DJANGO_DEBUG="true" \
    DJANGO_SECRET_KEY="kisanrakshak-dev-secret" \
    bash -c "${source_maybe}python3 manage.py migrate --run-syncdb 2>&1 | tail -1" || warn "Migration had issues"

    DATABASE_URL="sqlite:///db.sqlite3" \
    DJANGO_DEBUG="true" \
    DJANGO_SECRET_KEY="kisanrakshak-dev-secret" \
    bash -c "${source_maybe}python3 manage.py runserver 0.0.0.0:8000 &" &
    ML_PID=$!

    for i in $(seq 1 15); do
        if curl -sf http://localhost:8000/health >/dev/null 2>&1; then
            ok "ML API running at http://localhost:8000"
            return 0
        fi
        sleep 1
    done
    fail "ML API failed to start"
}

start_dashboard() {
    info "Starting Dashboard (Vite) on port 3000..."

    cd "$ROOT/dashboard"
    if [ ! -f package.json ]; then
        fail "package.json not found in dashboard/"
    fi

    if [ ! -d node_modules ]; then
        npm install --silent 2>/dev/null || warn "npm install had issues"
    fi

    rm -rf node_modules/.vite 2>/dev/null || true

    VITE_WS_URL=ws://localhost:8080/ws/alerts \
    npx vite --host 0.0.0.0 --port 3000 --force &
    DASHBOARD_PID=$!

    for i in $(seq 1 15); do
        if curl -sf http://localhost:3000 >/dev/null 2>&1; then
            ok "Dashboard running at http://localhost:3000"
            return 0
        fi
        sleep 1
    done

    warn "Dashboard failed to start. Retrying..."
    kill "$DASHBOARD_PID" 2>/dev/null || true
    sleep 1

    VITE_WS_URL=ws://localhost:8080/ws/alerts \
    npx vite --host 0.0.0.0 --port 3000 --force &
    DASHBOARD_PID=$!

    for i in $(seq 1 20); do
        if curl -sf http://localhost:3000 >/dev/null 2>&1; then
            ok "Dashboard running at http://localhost:3000"
            return 0
        fi
        sleep 1
    done
    fail "Dashboard failed to start"
}

start_ingest() {
    if ! command -v go >/dev/null 2>&1; then
        warn "Go not found — skipping ingest service (WebSocket alerts unavailable)"
        return 0
    fi

    PG_URL="postgres://kisanrakshak:kisanrakshak_dev@localhost:5432/kisanrakshak?sslmode=disable"
    if ! PGPASSWORD=kisanrakshak_dev psql -h localhost -U kisanrakshak -d kisanrakshak -c "SELECT 1" >/dev/null 2>&1; then
        warn "PostgreSQL not accessible — skipping ingest service"
        return 0
    fi

    info "Starting Go Ingest service on port 8080..."
    cd "$ROOT/ingest"

    DATABASE_URL="$PG_URL" \
    PORT="8080" \
    MOCK_DATA="true" \
    CDI_SERVICE_URL="http://localhost:8000/api/v1/recompute" \
    go run ./cmd/pipeline &
    INGEST_PID=$!

    for i in $(seq 1 20); do
        if curl -sf http://localhost:8080/health >/dev/null 2>&1; then
            ok "Go Ingest running at http://localhost:8080"
            ok "WebSocket: ws://localhost:8080/ws/alerts"
            return 0
        fi
        sleep 1
    done
    warn "Go Ingest failed to start — dashboard will use mock data"
}

verify_connections() {
    info "Verifying service connections..."
    local all_ok=true

    if curl -sf http://localhost:8000/health >/dev/null 2>&1; then
        ok "ML API health: OK"
    else
        warn "ML API health: FAIL"
        all_ok=false
    fi

    local cdi_test
    cdi_test=$(curl -sf http://localhost:8000/api/v1/cdi/rankings 2>/dev/null | python3 -c "import sys,json; d=json.load(sys.stdin); print(f'{len(d)} districts, top: {d[0][\"district_name\"]} CDI={d[0][\"cdi_score\"]}')" 2>/dev/null || echo "FAIL")
    if [ "$cdi_test" != "FAIL" ]; then
        ok "CDI Rankings: $cdi_test"
    else
        warn "CDI Rankings: FAIL — dashboard will use mock data"
    fi

    if curl -sf http://localhost:8080/health >/dev/null 2>&1; then
        ok "Ingest WebSocket: ws://localhost:8080/ws/alerts"
        ok "Dashboard → Go Ingest via Vite proxy: ws://localhost:3000/ws → ws://localhost:8080/ws/alerts"
    fi

    if curl -sf http://localhost:3000 >/dev/null 2>&1; then
        ok "Dashboard: http://localhost:3000"
    fi

    echo ""
    echo -e "${GREEN}${BOLD}  Data Flow:${NC}"
    echo -e "  ${BOLD}Dashboard (React)${NC}  →  Vite proxy  →  ${BOLD}ML API (Django)${NC}"
    echo -e "  http://localhost:3000/api/*     →     http://localhost:8000/api/v1/*"
    echo ""
    echo -e "  ${BOLD}Dashboard (React)${NC}  →  Vite proxy  →  ${BOLD}Go Ingest (WebSocket)${NC}"
    echo -e "  ws://localhost:3000/ws/*        →     ws://localhost:8080/ws/alerts"
    echo ""
    echo -e "  ${BOLD}Go Ingest${NC}  →  PostgreSQL  →  ${BOLD}ML API${NC}"
    echo -e "  Fetches AgMarknet/IMD/NASA     →  TimescaleDB  →  Computes CDI"

    if [ "$all_ok" = false ]; then
        warn "Some checks failed — dashboard will use mock data fallback"
    fi
}

print_summary() {
    echo ""
    echo -e "${CYAN}${BOLD}╔═══════════════════════════════════════════════╗${NC}"
    echo -e "${CYAN}${BOLD}║     KISANRAKSHAK — FARMER DISTress            ║${NC}"
    echo -e "${CYAN}${BOLD}║     EARLY WARNING SYSTEM — READY               ║${NC}"
    echo -e "${CYAN}${BOLD}╚═══════════════════════════════════════════════╝${NC}"
    echo ""
    echo -e "  ${BOLD}Dashboard:${NC}  http://localhost:3000"
    echo -e "  ${BOLD}ML API:${NC}     http://localhost:8000/api/v1/"
    echo -e "  ${BOLD}Health:${NC}     http://localhost:8000/health"
    echo ""
    echo -e "  ${YELLOW}Quick test:${NC}"
    echo -e "    curl http://localhost:8000/api/v1/cdi/rankings | head"
    echo ""
    echo -e "  ${YELLOW}Take screenshots of:${NC}"
    echo -e "    1. http://localhost:3000 — District heatmap + Alert Panel"
    echo -e "    2. Click a district — Detail view with SHAP feature breakdown"
    echo -e "    3. CDI Trend chart — Time-series with thresholds"
    echo ""
    echo -e "  ${YELLOW}Press Ctrl+C to stop all services${NC}"
    echo ""
}

seed_data_once() {
    info "Seeding initial CDI data..."
    local seeded
    seeded=$(curl -sf -X POST http://localhost:8000/api/v1/recompute 2>/dev/null | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('message',''))" 2>/dev/null || echo "")
    if [ -n "$seeded" ]; then
        ok "CDI computed: $seeded"
    else
        warn "CDI recompute failed — dashboard uses mock data"
    fi
}

main() {
    echo -e "${CYAN}${BOLD}"
    echo "  ╔═══════════════════════════════════════════╗"
    echo "  ║        KISANRAKSHAK — LAUNCH SEQUENCE      ║"
    echo "  ║   Farmer Distress Early Warning System     ║"
    echo "  ╚═══════════════════════════════════════════╝"
    echo -e "${NC}"

    check_prereqs
    start_ml_api
    start_dashboard
    start_ingest
    seed_data_once
    verify_connections
    print_summary

    wait
}

main "$@"
