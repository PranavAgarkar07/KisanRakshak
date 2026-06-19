#!/usr/bin/env bash
set -euo pipefail

BOLD='\033[1m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
CYAN='\033[0;36m'
NC='\033[0m'

PASS=0
FAIL=0

pass() { PASS=$((PASS+1)); echo -e "  ${GREEN}✓ PASS${NC} $1"; }
fail() { FAIL=$((FAIL+1)); echo -e "  ${RED}✗ FAIL${NC} $1"; }

check_http() {
    local url="$1" name="$2" expected="$3"
    local status
    status=$(curl -sf -o /dev/null -w "%{http_code}" "$url" 2>/dev/null || echo "000")
    if [ "$status" = "$expected" ]; then
        pass "$name (HTTP $status)"
    else
        fail "$name — expected HTTP $expected, got $status"
    fi
}

check_json() {
    local url="$1" name="$2" jq_query="$3"
    local result
    result=$(curl -sf "$url" 2>/dev/null | python3 -c "import sys,json; d=json.load(sys.stdin); print($jq_query)" 2>/dev/null || echo "ERROR")
    if [ "$result" = "True" ] || [ "$result" = "true" ]; then
        pass "$name"
    else
        fail "$name — check failed: $result"
    fi
}

echo -e "${CYAN}${BOLD}"
echo "  ╔═══════════════════════════════════════════╗"
echo "  ║    KISANRAKSHAK — VERIFICATION SUITE       ║"
echo "  ╚═══════════════════════════════════════════╝"
echo -e "${NC}"

echo -e "\n${BOLD}1. Core Service Health${NC}"
check_http "http://localhost:8080/health" "Ingestion Service" "200"
check_http "http://localhost:8000/health" "ML Service" "200"
check_http "http://localhost:3000" "Dashboard" "200"

echo -e "\n${BOLD}2. ML API Endpoints${NC}"
check_http "http://localhost:8000/api/v1/cdi/rankings" "CDI Rankings" "200"
check_http "http://localhost:8000/api/v1/cdi/yavatmal" "CDI Detail — Yavatmal" "200"
check_http "http://localhost:8000/api/v1/cdi/history/yavatmal" "CDI History — Yavatmal" "200"
check_http "http://localhost:8000/api/v1/alerts" "Alerts List" "200"
check_http "http://localhost:8000/api/v1/metrics/yavatmal" "Metrics — Yavatmal" "200"

echo -e "\n${BOLD}3. CDI Score Verification${NC}"
check_json "http://localhost:8000/api/v1/cdi/yavatmal" "Yavatmal CDI > 70 (Critical)" \
    "d.get('cdi_score', 0) > 70"
check_json "http://localhost:8000/api/v1/cdi/nagpur" "Nagpur CDI <= 30 (Low)" \
    "d.get('cdi_score', 100) <= 30"
check_json "http://localhost:8000/api/v1/cdi/rankings" "Top ranking is critical" \
    "len(d) > 0 and d[0].get('alert_level') == 'critical'"
check_json "http://localhost:8000/api/v1/cdi/rankings" "At least 10 districts ranked" \
    "len(d) >= 10"

echo -e "\n${BOLD}4. Alert Verification${NC}"
check_json "http://localhost:8000/api/v1/alerts" "Critical alerts exist for Yavatmal" \
    "any(a.get('alert_level') == 'critical' and 'yavatmal' in str(a).lower() for a in d)"

echo -e "\n${BOLD}5. Ingestion Pipeline${NC}"
check_json "http://localhost:8080/health" "Database connected" \
    "d.get('database') == 'ok'"

echo -e "\n${BOLD}6. Dashboard Content${NC}"
check_http "http://localhost:3000" "Dashboard serves HTML" "200"

echo ""
echo -e "${BOLD}═══════════════════════════════════════════${NC}"
echo -e "  Results: ${GREEN}$PASS passed${NC}, ${RED}$FAIL failed${NC}"
echo -e "${BOLD}═══════════════════════════════════════════${NC}"

if [ "$FAIL" -gt 0 ]; then
    echo -e "  ${YELLOW}Some checks failed. Review above for details.${NC}"
    exit 1
fi
echo -e "  ${GREEN}All systems operational.${NC}"
exit 0
