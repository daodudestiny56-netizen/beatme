#!/usr/bin/env bash
# Checks a running deployment end to end. Run as root:
#   sudo bash /opt/beatme/deploy/healthcheck.sh beatme.example.com
set -uo pipefail
DOMAIN="${1:?Usage: healthcheck.sh <domain>}"
FAILED=0
ok() { printf '  \033[32mok\033[0m    %s\n' "$1"; }
bad() {
  printf '  \033[31mFAIL\033[0m  %s\n' "$1"
  FAILED=1
}

for unit in postgresql caddy beatme-fiber beatme-api beatme-backup.timer; do
  if systemctl is-active --quiet "$unit"; then ok "$unit running"; else bad "$unit is not running"; fi
done

if curl -fsS http://127.0.0.1:4000/health | grep -q '"db":"ok"'; then
  ok "API healthy, database connected"
else
  bad "API health check on 127.0.0.1:4000"
fi
if curl -fsS "https://$DOMAIN/api/health" > /dev/null; then
  ok "https://$DOMAIN/api reachable (certificate and proxy)"
else
  bad "https://$DOMAIN/api/health"
fi
if curl -fsS "https://$DOMAIN/" | grep -qi 'id="root"'; then
  ok "web app served"
else
  bad "web app at https://$DOMAIN/"
fi
if curl -fsSI "https://$DOMAIN/" | grep -qi strict-transport-security; then
  ok "security headers present"
else
  bad "security headers"
fi
REGISTERED="$(journalctl -u beatme-api -n 300 --no-pager | grep -o '[0-9]* of [0-9]* wallet nodes registered' | tail -1)"
if [ -n "$REGISTERED" ]; then ok "$REGISTERED"; else bad "wallet nodes not registered (journalctl -u beatme-api)"; fi

echo "  Fiber nodes and channels:"
sudo -u beatme -H bash -lc "cd /opt/beatme && pnpm --silent fiber status" | sed 's/^/        /'

if [ "$FAILED" -eq 0 ]; then echo "All checks passed."; else
  echo "Some checks failed."
  exit 1
fi
