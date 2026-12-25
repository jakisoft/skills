#!/usr/bin/env bash
# Buka browser di display virtual untuk login Google AI Studio, hanya bila
# sesi di ./profile sudah tidak valid.
#
# Alur otomatis:
#   1. cek sesi (session.py) — kalau masih valid, langsung keluar
#   2. nyalakan Xvfb + x11vnc + websockify (kalau belum jalan)
#   3. buka noVNC lewat Caddy
#   4. buka browser, tunggu sampai kamu login
#   5. setelah login terdeteksi (atau kamu menutup browser / Ctrl+C),
#      semua layanan dimatikan lagi
#
# Pakai:  ./login_ai_studio.sh           # hanya kalau sesi tidak valid
#         ./login_ai_studio.sh --force   # paksa buka walau sesi valid
set -uo pipefail
cd "$(dirname "$0")"

DISPLAY_NUM=101
VNC_PORT=5900
WEB_PORT=6080
LOGIN_TIMEOUT="${LOGIN_TIMEOUT:-1800}"   # detik menunggu login (default 30 menit)
STARTED=()                               # layanan yang dinyalakan skrip ini

log()  { echo "[$(date +%H:%M:%S)] $*"; }
fail() { log "ERROR: $*"; exit 1; }

# Cari PID yang command line-nya cocok dengan pola regex, tanpa pernah
# mencocokkan shell pemanggil (yang command line-nya memuat nama skrip).
find_pids() {
  local re="$1" self=$$
  for d in /proc/[0-9]*; do
    pid=${d#/proc/}
    [ "$pid" = "$self" ] && continue
    { tr '\0' ' ' < "$d/cmdline"; } 2>/dev/null | grep -qE "$re" && echo "$pid"
  done
}

xvfb_pids()       { find_pids "^Xvfb :$DISPLAY_NUM( |\$)"; }
x11vnc_pids()     { find_pids "^x11vnc -display :$DISPLAY_NUM( |\$)"; }
websockify_pids() { find_pids "(^|/)websockify .*$WEB_PORT 127\\.0\\.0\\.1:$VNC_PORT( |\$)"; }

display_running()   { [ -n "$(xvfb_pids)" ]; }
vnc_running()       { [ -n "$(x11vnc_pids)" ]; }
websockify_running() { [ -n "$(websockify_pids)" ]; }

# Matikan satu jenis layanan (hanya milik display/port kita).
stop_service() {
  local pids
  case "$1" in
    xvfb)       pids=$(xvfb_pids) ;;
    x11vnc)     pids=$(x11vnc_pids) ;;
    websockify) pids=$(websockify_pids) ;;
  esac
  [ -n "$pids" ] || return 0
  # shellcheck disable=SC2086
  kill $pids 2>/dev/null || true
  sleep 1
  # shellcheck disable=SC2086
  kill -9 $pids 2>/dev/null || true
}

# --- 0. opsi --stop: bersihkan sisa layanan VNC lalu keluar ------------------
DISPLAY_NUM="${DISPLAY_NUM:-101}"
VNC_PORT="${VNC_PORT:-5900}"
WEB_PORT="${WEB_PORT:-6080}"
PUBLIC_IP="${PUBLIC_IP:-$(hostname -I 2>/dev/null | awk '{print $1}')}"
if [ -z "${PUBLIC_HOST:-}" ]; then
  if [ -n "$PUBLIC_IP" ]; then
    # sslip.io memetakan a-b-c-d.sslip.io ke IP a.b.c.d
    PUBLIC_HOST="aistudio-${PUBLIC_IP//./-}.sslip.io"
  else
    PUBLIC_HOST="aistudio-139-162-61-144.sslip.io"
  fi
fi
CADDYFILE="${CADDYFILE:-/etc/caddy/Caddyfile}"

FORCE=0
PROFILE_DIR="$PWD/profile"
while [ $# -gt 0 ]; do
  case "$1" in
    --force)   FORCE=1 ;;
    --stop)    STOP=1 ;;
    --profile) PROFILE_DIR="$2"; shift ;;
    --url)     START_URL="$2"; shift ;;
    *)         fail "opsi tidak dikenal: $1 (pakai --force, --stop, --profile DIR, --url URL)" ;;
  esac
  shift
done

if [ "${STOP:-0}" = "1" ]; then
  stop_service xvfb
  stop_service x11vnc
  stop_service websockify
  python3 - "$CADDYFILE" "$PUBLIC_HOST" <<'PYC'
import sys

path, host = sys.argv[1], sys.argv[2]
try:
    s = open(path).read()
except OSError:
    sys.exit(0)
i = s.find("\n# AIStudioScrape: noVNC")
if i < 0:
    i = s.find("\n" + host + " {")
if i < 0:
    sys.exit(0)
j = s.find("}", s.find(host, i)) + 1
open(path, "w").write((s[:i] + s[j:]).rstrip() + "\n")
PYC
  systemctl reload caddy 2>/dev/null || true
  rm -f logs/.vncpass
  log "layanan VNC dimatikan"
  exit 0
fi

# --- 0b. cek prasyarat python ------------------------------------------------
[ -x .venv/bin/python ] || fail ".venv belum ada. Jalankan:
  python3 -m venv .venv && .venv/bin/pip install -r requirements.txt && .venv/bin/python -m camoufox fetch"

# --- 0c. cek sesi -----------------------------------------------------------
if [ "$FORCE" = "0" ]; then
  if status=$(.venv/bin/python -c 'import sys; from session import check_session; v,w=check_session(sys.argv[1]); print(("VALID  : " if v else "INVALID: ")+w); sys.exit(0 if v else 1)' "$PROFILE_DIR" 2>&1); then
    log "sesi masih valid, VNC tidak perlu dinyalakan"
    log "  $status"
    exit 0
  fi
  log "sesi tidak valid:"
  log "  $status"
  log "menyiapkan VNC untuk login..."
else
  log "--force: membuka VNC walau sesi valid"
fi

# --- 1. konfigurasi ---------------------------------------------------------

if [ -z "${AISTUDIO_VNC_PASSWORD:-}" ]; then
  AISTUDIO_VNC_PASSWORD=$(grep -E '^AISTUDIO_VNC_PASSWORD=' .env 2>/dev/null | cut -d= -f2- || true)
fi
[ -n "$AISTUDIO_VNC_PASSWORD" ] || fail "AISTUDIO_VNC_PASSWORD belum diset di .env"

for bin in Xvfb x11vnc websockify xdpyinfo; do
  command -v "$bin" >/dev/null || fail "$bin tidak terpasang (apt install xvfb x11vnc websockify x11-utils)"
done
[ -d /usr/share/novnc ] || fail "noVNC tidak ada di /usr/share/novnc"

# logs/ memuat URL + password VNC, profile/ memuat cookie login Google:
# keduanya hanya boleh dibaca root.
mkdir -p logs profile
chmod 700 logs profile 2>/dev/null || true
touch logs/login.log && chmod 600 logs/login.log 2>/dev/null || true

# --- 2. matikan semuanya saat selesai --------------------------------------
cleanup() {
  log "mematikan layanan VNC..."
  for svc in "${STARTED[@]}"; do
    case "$svc" in
      xvfb)       stop_service xvfb ;;
      x11vnc)     stop_service x11vnc ;;
      websockify) stop_service websockify ;;
    esac
  done
  remove_caddy_block
  rm -f "logs/.vncpass"
  sleep 1
  log "selesai."
}
trap 'cleanup; exit 130' INT TERM HUP
trap cleanup EXIT

# --- 3. Xvfb ---------------------------------------------------------------
if display_running; then
  log "Xvfb :$DISPLAY_NUM sudah jalan (dipakai bersama, tidak dimatikan nanti)"
else
  setsid nohup Xvfb ":$DISPLAY_NUM" -screen 0 1600x1000x24 -nolisten tcp \
    > logs/xvfb.log 2>&1 < /dev/null &
  STARTED+=(xvfb)
  sleep 2
  log "Xvfb :$DISPLAY_NUM dinyalakan"
fi
export DISPLAY=":$DISPLAY_NUM"

# --- 4. x11vnc -------------------------------------------------------------
if vnc_running; then
  log "x11vnc sudah jalan (dipakai bersama, tidak dimatikan nanti)"
else
  VNC_PASSFILE="$PWD/logs/.vncpass"
  ( umask 077; x11vnc -storepasswd "$AISTUDIO_VNC_PASSWORD" "$VNC_PASSFILE" >/dev/null 2>&1 ) \
    || fail "gagal membuat file password VNC"
  setsid nohup x11vnc -display ":$DISPLAY_NUM" -rfbauth "$VNC_PASSFILE" \
    -forever -shared -listen 127.0.0.1 -rfbport "$VNC_PORT" -quiet \
    > logs/x11vnc.log 2>&1 < /dev/null &
  STARTED+=(x11vnc)
  sleep 2
  log "x11vnc listen 127.0.0.1:$VNC_PORT"
fi

# --- 5. websockify ---------------------------------------------------------
if websockify_running; then
  log "websockify sudah jalan"
else
  setsid nohup websockify --web /usr/share/novnc "$WEB_PORT" "127.0.0.1:$VNC_PORT" \
    > logs/websockify.log 2>&1 < /dev/null &
  STARTED+=(websockify)
  sleep 2
  log "websockify listen :$WEB_PORT"
fi

# --- 6. blok Caddy ---------------------------------------------------------
add_caddy_block() {
  if grep -q "$PUBLIC_HOST" "$CADDYFILE" 2>/dev/null; then
    return 0
  fi
  cp "$CADDYFILE" "$CADDYFILE.bak-aistudio" 2>/dev/null
  cat >> "$CADDYFILE" <<EOF

# AIStudioScrape: noVNC untuk login manual (dikelola login_ai_studio.sh)
$PUBLIC_HOST {
	reverse_proxy 127.0.0.1:$WEB_PORT
}
EOF
  systemctl reload caddy 2>/dev/null || caddy reload --config "$CADDYFILE" 2>/dev/null || true
  sleep 2
  log "blok Caddy ditambahkan untuk $PUBLIC_HOST"
}

remove_caddy_block() {
  grep -q "$PUBLIC_HOST" "$CADDYFILE" 2>/dev/null || return 0
  python3 - "$CADDYFILE" "$PUBLIC_HOST" <<'PY'
import sys
path, host = sys.argv[1], sys.argv[2]
s = open(path).read()
marker = f"\n# AIStudioScrape: noVNC untuk login manual (dikelola login_ai_studio.sh)\n{host} {{"
start = s.find(marker)
if start == -1:
    start = s.find(f"\n{host} {{")
if start == -1:
    sys.exit(0)
end = s.find("}", s.find(host)) + 1
open(path, "w").write((s[:start] + s[end:]).rstrip() + "\n")
PY
  systemctl reload caddy 2>/dev/null || caddy reload --config "$CADDYFILE" 2>/dev/null || true
  log "blok Caddy dihapus"
}

if command -v caddy >/dev/null && [ -w "$CADDYFILE" ]; then
  add_caddy_block
  VNC_URL="https://$PUBLIC_HOST/vnc.html?autoconnect=1&resize=scale"
else
  VNC_URL="http://${PUBLIC_IP:-139.162.61.144}:$WEB_PORT/vnc.html?autoconnect=1&resize=scale"
  log "Caddy tidak tersedia; buka port $WEB_PORT ke publik atau pakai SSH tunnel"
fi

# --- 7. buka browser -------------------------------------------------------
log "buka noVNC: $VNC_URL"
log "password VNC: lihat AISTUDIO_VNC_PASSWORD di .env"

rm -f profile/lock profile/.parentlock

# pastikan display benar-benar siap sebelum browser dibuka
if ! xdpyinfo -display ":$DISPLAY_NUM" >/dev/null 2>&1; then
  log "display :$DISPLAY_NUM belum siap, menunggu..."
  for _ in $(seq 1 15); do
    sleep 1
    xdpyinfo -display ":$DISPLAY_NUM" >/dev/null 2>&1 && break
  done
fi
xdpyinfo -display ":$DISPLAY_NUM" >/dev/null 2>&1 \
  || fail "display :$DISPLAY_NUM tidak bisa dibuka (lihat logs/xvfb.log)"

.venv/bin/python login_browser.py "$VNC_URL" "$LOGIN_TIMEOUT" "$PROFILE_DIR" ${START_URL:+"$START_URL"} > logs/login-browser.log 2>&1 &
BROWSER_PID=$!

# tampilkan log browser sambil menunggu, dan berhenti bila sinyal diterima
tail -f logs/login-browser.log 2>/dev/null | sed -u 's/^/  /' &
TAIL_PID=$!
wait "$BROWSER_PID"
kill "$TAIL_PID" 2>/dev/null
kill "$BROWSER_PID" 2>/dev/null

log "browser ditutup, sesi tersimpan di ./profile"
