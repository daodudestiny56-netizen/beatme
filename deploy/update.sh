#!/usr/bin/env bash
# Deploys the latest main branch: pull, install, build, restart the API. Run as root:
#   sudo bash /opt/beatme/deploy/update.sh
# The Fiber nodes keep running. The API applies any new database migrations when it starts.
set -euo pipefail
[ "$(id -u)" -eq 0 ] || { echo "Run as root (sudo)."; exit 1; }
APP=/opt/beatme
run() { sudo -u beatme -H bash -lc "cd $APP && $1"; }

run "git pull --ff-only"
run "pnpm install --frozen-lockfile"
run "VITE_STORE_API_URL=/api pnpm -r build"
install -m 644 "$APP"/deploy/systemd/*.service "$APP"/deploy/systemd/*.timer /etc/systemd/system/
chmod 755 "$APP"/deploy/*.sh
systemctl daemon-reload
systemctl restart beatme-api
sleep 4
curl -fsS http://127.0.0.1:4000/health
echo
echo "Now running: $(run 'git log --oneline -1')"
