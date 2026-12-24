#!/bin/sh
# MMDB Remote 连接自检脚本（在要连接的机器上运行）
# 用法: sh check-connect.sh [base-url]
# 默认: http://proxy.tangpande.cn:19393
set -u

BASE="${1:-http://proxy.tangpande.cn:19393}"
BASE="${BASE%/}"
HOST=$(printf '%s' "$BASE" | sed -E 's#^[a-zA-Z]+://##; s#[/:].*$##')
TMP=""
cleanup() { [ -n "$TMP" ] && rm -f "$TMP"; }
trap cleanup EXIT HUP INT TERM

echo "== MMDB Remote connect check"
echo "base: $BASE"
echo "host: $HOST"
echo

echo "== 1. DNS (AAAA is required; A is normally empty)"
if command -v dig >/dev/null 2>&1; then
  echo "AAAA: $(dig +short AAAA "$HOST" | tr '\n' ' ')"
  echo "A:    $(dig +short A "$HOST" | tr '\n' ' ')"
elif command -v nslookup >/dev/null 2>&1; then
  nslookup -type=AAAA "$HOST" 2>/dev/null | tail -5
else
  echo "(no dig/nslookup here; skipping DNS check)"
fi
echo

echo "== 2. /health"
if ! health=$(curl -fsS --max-time 10 "$BASE/health" 2>&1); then
  echo "FAIL: $health"
  echo "See troubleshooting.md (IPv6? port 19393? http not https?)"
  exit 1
fi
echo "OK: $health"
echo

echo "== 3. /app-info.json"
if ! info=$(curl -fsS --max-time 10 "$BASE/app-info.json" 2>&1); then
  echo "FAIL: $info"
  exit 1
fi
printf '%s\n' "$info"
expected_sha=$(printf '%s' "$info" | sed -n 's/.*"apkSha256"[[:space:]]*:[[:space:]]*"\([0-9a-fA-F]*\)".*/\1/p')
expected_size=$(printf '%s' "$info" | sed -n 's/.*"apkSize"[[:space:]]*:[[:space:]]*\([0-9][0-9]*\).*/\1/p')
echo "expected: size=$expected_size sha=$expected_sha"
echo

echo "== 4. /app.apk download + verify"
TMP=$(mktemp 2>/dev/null || echo "/tmp/mmdb-remote-check.$$")
if ! curl -fsS --max-time 120 "$BASE/app.apk" -o "$TMP"; then
  echo "FAIL: could not download app.apk"
  exit 1
fi
actual_size=$(wc -c < "$TMP" | tr -d ' ')
if command -v sha256sum >/dev/null 2>&1; then
  actual_sha=$(sha256sum "$TMP" | awk '{print $1}')
elif command -v shasum >/dev/null 2>&1; then
  actual_sha=$(shasum -a 256 "$TMP" | awk '{print $1}')
else
  actual_sha="(no sha256 tool)"
fi
echo "downloaded: size=$actual_size sha=$actual_sha"
status=0
if [ -n "$expected_size" ] && [ "$actual_size" = "$expected_size" ]; then
  echo "size OK"
else
  echo "SIZE MISMATCH"; status=1
fi
if [ -n "$expected_sha" ] && [ "$actual_sha" = "$expected_sha" ]; then
  echo "sha256 OK"
else
  echo "SHA256 MISMATCH"; status=1
fi
echo

echo "== 5. /qr.svg"
if curl -fsS --max-time 10 -o /dev/null "$BASE/qr.svg"; then echo "OK"; else echo "FAIL"; status=1; fi
echo

if [ "$status" = 0 ]; then
  echo "RESULT: PASS"
else
  echo "RESULT: FAIL"
fi
exit "$status"
