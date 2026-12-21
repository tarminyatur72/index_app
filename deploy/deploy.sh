#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────
#  App Index — deployment script
#
#  Target: 192.168.10.115, nginx on port 80 (static files + /health/* proxies).
#  Run only AFTER Factures has been moved to nginx 84 / uvicorn 8004
#  (factures_app_repo/deploy/deploy.sh); this script refuses otherwise.
#
#  Targets:
#    frontend  – static files only (index.html, style.css, app.js)
#    all       – frontend + nginx config (default)
#
#  Usage:
#    ./deploy.sh [frontend|all]
#
#  Optional env overrides:
#    DEPLOY_USER  (default: root)
#    DEPLOY_HOST  (default: 192.168.10.115)
# ─────────────────────────────────────────────────────────────────
set -euo pipefail

TARGET="${1:-all}"
DEPLOY_USER="${DEPLOY_USER:-root}"
DEPLOY_HOST="${DEPLOY_HOST:-192.168.10.115}"
REMOTE="${DEPLOY_USER}@${DEPLOY_HOST}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(dirname "${SCRIPT_DIR}")"

LOCAL_WEB_DIR="${APP_DIR}/web"
LOCAL_NGINX_CONF="${APP_DIR}/nginx/index.nginx.conf"
WEB_FILES=(index.html style.css app.js)

REMOTE_WEB_DIR="/usr/share/nginx/html/index"
REMOTE_NGINX_CONF="/etc/nginx/conf.d/index.conf"

log() { printf '\n[%s] %s\n' "$(date +'%Y-%m-%d %H:%M:%S')" "$*"; }

require_file() {
  if [[ ! -f "$1" ]]; then
    echo "Error: file not found: $1" >&2
    exit 1
  fi
}

for f in "${WEB_FILES[@]}"; do require_file "${LOCAL_WEB_DIR}/${f}"; done
require_file "${LOCAL_NGINX_CONF}"

preflight() {
  log "Preflight: Factures must already be on port 84 and nothing else may hold port 80"
  ssh "${REMOTE}" "bash -s" <<'EOSSH'
set -euo pipefail

if ! curl -fsS --max-time 3 http://127.0.0.1:84/api/health >/dev/null; then
  echo "Error: Factures does not answer on 127.0.0.1:84. Deploy Factures first." >&2
  exit 1
fi

# Another app config on port 80 would conflict with the index.
others="$(grep -RlsE --include='*.conf' '^[[:space:]]*listen[[:space:]]+(\[::\]:)?80([[:space:];]|$)' /etc/nginx/conf.d 2>/dev/null | grep -v '/index\.conf$' || true)"
if [[ -n "${others}" ]]; then
  echo "Error: other nginx config(s) still listen on port 80:" >&2
  echo "${others}" >&2
  exit 1
fi

# A stock server block in nginx.conf is tolerated: the index uses default_server and is verified after reload.
if grep -qE '^[[:space:]]*listen[[:space:]]+(\[::\]:)?80([[:space:];]|$)' /etc/nginx/nginx.conf; then
  echo "Warning: /etc/nginx/nginx.conf also has a server block on port 80:" >&2
  grep -nE '^[[:space:]]*listen[[:space:]]+(\[::\]:)?80([[:space:];]|$)' /etc/nginx/nginx.conf >&2
fi

# Port 80 must be free or held by nginx itself.
holder="$(ss -ltnpH 'sport = :80' | grep -v '"nginx"' || true)"
if [[ -n "${holder}" ]]; then
  echo "Error: port 80 is held by a non-nginx process:" >&2
  echo "${holder}" >&2
  exit 1
fi
EOSSH
}

deploy_frontend() {
  log "Frontend: ${WEB_FILES[*]} -> ${REMOTE}:${REMOTE_WEB_DIR}/"
  ssh "${REMOTE}" "mkdir -p ${REMOTE_WEB_DIR}"
  for f in "${WEB_FILES[@]}"; do
    scp "${LOCAL_WEB_DIR}/${f}" "${REMOTE}:${REMOTE_WEB_DIR}/"
  done
  ssh "${REMOTE}" "chown -R nginx:nginx ${REMOTE_WEB_DIR}; command -v restorecon >/dev/null && restorecon -R ${REMOTE_WEB_DIR} || true"
}

deploy_nginx() {
  log "Staging nginx config"
  local stage
  stage="$(ssh "${REMOTE}" "mktemp /tmp/index.conf.XXXXXX")"
  scp "${LOCAL_NGINX_CONF}" "${REMOTE}:${stage}"

  log "Installing nginx config (rolls back on failure)"
  ssh "${REMOTE}" "bash -s -- '${stage}' '${REMOTE_NGINX_CONF}'" <<'EOSSH'
set -euo pipefail

stage="$1"; conf="$2"
bak="${conf}.bak-$(date +%Y%m%d%H%M%S)"
had_conf=0
if [[ -f "${conf}" ]]; then cp -a "${conf}" "${bak}"; had_conf=1; fi

rollback() {
  echo "Deployment failed, restoring previous nginx state" >&2
  if [[ "${had_conf}" == 1 ]]; then cp -a "${bak}" "${conf}"; else rm -f "${conf}"; fi
  if nginx -t; then systemctl reload nginx || true; fi
  exit 1
}

# install (not mv) so the file gets the destination's SELinux context
install -m 0644 "${stage}" "${conf}"
rm -f "${stage}"
if command -v restorecon >/dev/null 2>&1; then restorecon "${conf}" || true; fi

nginx -t || rollback
# reload, never restart: a failure keeps the old workers serving the other apps
systemctl reload nginx || rollback

sleep 1
ss -ltnH 'sport = :80' | grep -q . || rollback
body="$(curl -fsS --max-time 3 http://127.0.0.1/)" || rollback
grep -q '<title>App Index</title>' <<<"${body}" || rollback
body="$(curl -fsS --max-time 3 -H 'Host: example.invalid' http://127.0.0.1/)" || rollback
grep -q '<title>App Index</title>' <<<"${body}" || rollback
curl -fsS --max-time 5 http://127.0.0.1/health/factures >/dev/null || rollback

for app in billard crib-score mordor factures motorcycle; do
  printf '%-11s %s\n' "${app}" "$(curl -sS --max-time 5 -o /dev/null -w '%{http_code}' "http://127.0.0.1/health/${app}" || echo fail)"
done
EOSSH
}

case "${TARGET}" in
  frontend)
    deploy_frontend
    ;;
  all)
    preflight
    deploy_frontend
    deploy_nginx
    ;;
  *)
    echo "Usage: $0 {frontend|all}" >&2
    exit 1
    ;;
esac

log "Deployment complete: ${TARGET}"
echo "   App: http://${DEPLOY_HOST}/"
