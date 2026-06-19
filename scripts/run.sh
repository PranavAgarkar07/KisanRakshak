#!/usr/bin/env bash
set -euo pipefail

BOLD='\033[1m'
DIM='\033[2m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
CYAN='\033[0;36m'
NC='\033[0m'

ROOT="$(dirname "$0")/.."

info()  { echo -e "${CYAN}${BOLD}[INFO]${NC}  $*"; }
ok()    { echo -e "${GREEN}${BOLD}[OK]${NC}    $*"; }
warn()  { echo -e "${YELLOW}${BOLD}[WARN]${NC}  $*"; }
fail()  { echo -e "${RED}${BOLD}[FAIL]${NC}  $*"; exit 1; }

cleanup() {
    info "Shutting down KisanRakshak..."
    docker compose -f "$ROOT/docker-compose.yml" down --remove-orphans 2>/dev/null || true
    kill "$INGEST_PID" 2>/dev/null || true
    kill "$ML_PID" 2>/dev/null || true
    kill "$DASHBOARD_PID" 2>/dev/null || true
    info "All services stopped."
}
trap cleanup EXIT INT TERM

check_prereqs() {
    info "Checking prerequisites..."

    command -v docker >/dev/null 2>&1 || fail "docker not found. Install it first."
    command -v go >/dev/null 2>&1 || fail "go not found. Install Go 1.22+."
    command -v python3 >/dev/null 2>&1 || fail "python3 not found. Install Python 3.11+."
    command -v node >/dev/null 2>&1 || fail "node not found. Install Node.js 20+."
    command -v npm >/dev/null 2>&1 || fail "npm not found."

    ok "All prerequisites satisfied."
}

build_services() {
    info "Building services..."

    echo -e "${DIM}"
    info "→ Building Go ingestion service..."
    (cd "$ROOT/ingest" && go build -o /dev/null ./cmd/pipeline) || fail "Go build failed"
    ok "Go ingestion service compiles."

    info "→ Installing Python ML dependencies..."
    (cd "$ROOT/ml" && pip install -q -r requirements.txt 2>/dev/null) || warn "pip install had issues (check requirements.txt)"
    ok "Python ML dependencies ready."

    info "→ Installing dashboard dependencies..."
    (cd "$ROOT/dashboard" && npm install --silent 2>/dev/null) || warn "npm install had issues"
    ok "Dashboard dependencies ready."
    echo -e "${NC}"
}

start_services() {
    info "Starting core services via Docker Compose..."

    docker compose -f "$ROOT/docker-compose.yml" up -d postgres ingest ml 2>&1 || fail "Docker Compose failed"

    info "Waiting for services to be healthy..."
    for i in $(seq 1 30); do
        if curl -sf http://localhost:8080/health >/dev/null 2>&1 && \
           curl -sf http://localhost:8000/health >/dev/null 2>&1; then
            break
        fi
        sleep 2
    done

    curl -sf http://localhost:8080/health >/dev/null 2>&1 || fail "Ingestion service not healthy"
    curl -sf http://localhost:8000/health >/dev/null 2>&1 || fail "ML service not healthy"
    ok "Core services running (ingest:8080, ml:8000, postgres:5432)"
}

start_dashboard_dev() {
    info "Starting dashboard dev server..."

    cd "$ROOT/dashboard"
    VITE_API_URL=http://localhost:8000/api VITE_WS_URL=ws://localhost:8080 npx vite --host 0.0.0.0 --port 3000 &
    DASHBOARD_PID=$!

    for i in $(seq 1 15); do
        if curl -sf http://localhost:3000 >/dev/null 2>&1; then
            break
        fi
        sleep 1
    done

    curl -sf http://localhost:3000 >/dev/null 2>&1 || fail "Dashboard not ready"
    ok "Dashboard running at http://localhost:3000"
}

trigger_seed_data() {
    info "Seeding initial data..."

    curl -sf -X POST http://localhost:8080/ingest/trigger/agmarknet >/dev/null 2>&1 && ok "AgMarknet ingestion triggered" || warn "AgMarknet trigger failed (mock data will be used)"
    curl -sf -X POST http://localhost:8080/ingest/trigger/imd >/dev/null 2>&1 && ok "IMD ingestion triggered" || warn "IMD trigger failed"
    curl -sf -X POST http://localhost:8080/ingest/trigger/nasa >/dev/null 2>&1 && ok "NASA ingestion triggered" || warn "NASA trigger failed"
    curl -sf -X POST http://localhost:8080/ingest/trigger/cdi_recompute >/dev/null 2>&1 && ok "CDI recompute triggered" || warn "CDI recompute trigger failed"

    info "Waiting for data pipeline to process..."
    sleep 10
}

print_summary() {
    echo ""
    echo -e "${CYAN}${BOLD}══════════════════════════════════════════════${NC}"
    echo -e "${CYAN}${BOLD}  KISANRAKSHAK — SYSTEM READY${NC}"
    echo -e "${CYAN}${BOLD}══════════════════════════════════════════════${NC}"
    echo ""
    echo -e "  Dashboard:    ${BOLD}http://localhost:3000${NC}"
    echo -e "  ML API:       ${BOLD}http://localhost:8000/api/v1/${NC}"
    echo -e "  Ingest API:   ${BOLD}http://localhost:8080/health${NC}"
    echo -e "  PostgreSQL:   ${BOLD}localhost:5432${NC}"
    echo ""
    echo -e "  ${DIM}Quick verification:${NC}"
    echo -e "  ${DIM}  curl http://localhost:8000/health${NC}"
    echo -e "  ${DIM}  curl http://localhost:8000/api/v1/cdi/rankings${NC}"
    echo -e "  ${DIM}  curl http://localhost:8080/health${NC}"
    echo ""
    echo -e "  ${YELLOW}Press Ctrl+C to stop all services${NC}"
    echo ""
}

main() {
    echo -e "${CYAN}${BOLD}"
    echo "  ╔═══════════════════════════════════════════╗"
    echo "  ║        KISANRAKSHAK — LAUNCH SEQUENCE      ║"
    echo "  ║   Farmer Distress Early Warning System     ║"
    echo "  ╚═══════════════════════════════════════════╝"
    echo -e "${NC}"

    check_prereqs
    build_services
    start_services
    start_dashboard_dev
    trigger_seed_data
    print_summary

    wait
}

main "$@"
