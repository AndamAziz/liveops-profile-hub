#!/usr/bin/env bash
# Checks a freshly built Kurd Tik server before it replaces the running site (deploy.sh starts the
# new build on a spare port and runs this). Exits 1 when the server does not start or any check fails.
# Usage: bash deploy/smoke-check.sh http://127.0.0.1:3299
set -uo pipefail
BASE="${1:?usage: smoke-check.sh <base url>}"
FAILED=0
pass() { printf '  ok    %s\n' "$1"; }
fail() {
  printf '  FAIL  %s (%s)\n' "$1" "$2"
  FAILED=1
}

# The new server has up to 40 seconds to start answering.
for _ in $(seq 1 80); do
  code=$(curl -s -m 2 -o /dev/null -w '%{http_code}' "$BASE/auth" || true)
  [ "$code" != "000" ] && break
  sleep 0.5
done
if [ "${code:-000}" = "000" ]; then
  echo "  FAIL  the new version did not start"
  exit 1
fi

# page <path>: answers 200 with a real page, never the "This page didn't load" error page.
LAST_BODY=""
page() {
  local out code body
  out=$(curl -sS -m 20 -w $'\n%{http_code}' "$BASE$1") || {
    fail "$1" "no answer"
    return
  }
  code=${out##*$'\n'}
  body=${out%$'\n'*}
  if [ "$code" != 200 ]; then
    fail "$1" "HTTP $code"
    return
  fi
  if grep -q "This page didn't load" <<<"$body"; then
    fail "$1" "error page"
    return
  fi
  LAST_BODY=$body
  pass "$1"
}

# status <name> <allowed codes, e.g. 200|206> <path> [curl options]
status() {
  local name=$1 want=$2 path=$3 code
  shift 3
  code=$(curl -sS -m 20 -o /dev/null -w '%{http_code}' "$@" "$BASE$path" || true)
  if [[ "|$want|" == *"|$code|"* ]]; then pass "$name"; else fail "$name" "HTTP ${code:-000}, wanted $want"; fi
}

page /
page /privacy
page /coins-policy
page /auth
# The page's own script files must load too (a broken build can render HTML without them).
asset=$(grep -o '/assets/[A-Za-z0-9._-]*\.js' <<<"$LAST_BODY" | head -1)
if [ -n "$asset" ]; then status "page script $asset" 200 "$asset"; else fail "page script" "none found in /auth"; fi
status "app API description" 200 /api/public/v1/openapi.json
# A made-up sign-in must be refused (401): the app API runs and has its sign-in settings.
status "app API sign-in check" 401 /api/public/v1/gifts -H "Authorization: Bearer smoke-check"
status "gift video" 206 /api/public/gift-video/big-lion.mp4 -H "Range: bytes=0-99"
status "app download" "200|206" /app/kurdtik.apk -r 0-1023

if [ "$FAILED" = 1 ]; then exit 1; fi
echo "  the new version passed every check"
