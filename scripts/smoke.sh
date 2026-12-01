#!/usr/bin/env bash
# Smoke test: one full day against a running preview (or any BASE_URL serving /api).
# Usage: scripts/smoke.sh [BASE_URL]   default http://localhost:5174
set -euo pipefail
BASE="${1:-${BASE_URL:-http://localhost:5174}}"
USER_HDR="x-rwhere-user: smoke-$(date +%s)"
fail() { echo "SMOKE FAIL: $*" >&2; exit 1; }

curl -fsS "$BASE/api/health" | grep -q '"ok":true' || fail "health"
curl -fsS "$BASE/game.html" | grep -q 'id="root"' || fail "webview not served"
DAY_JSON=$(curl -fsS -H "$USER_HDR" "$BASE/api/day") || fail "day"
DAY=$(printf '%s' "$DAY_JSON" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const j=JSON.parse(s);if(j.rounds.length!==5)process.exit(1);console.log(j.dayId)})') || fail "day shape"
for r in 0 1 2 3 4; do
  curl -fsS -H "$USER_HDR" -H 'Content-Type: application/json' \
    -d "{\"dayId\":\"$DAY\",\"round\":$r,\"x\":500,\"y\":350}" "$BASE/api/guess" | grep -q '"type":"guess"' || fail "guess $r"
done
curl -fsS -H "$USER_HDR" "$BASE/api/result?dayId=$DAY" | grep -q '"type":"result"' || fail "result"
echo "SMOKE OK ($BASE, day $DAY)"
