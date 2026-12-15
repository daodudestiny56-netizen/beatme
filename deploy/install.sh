#!/usr/bin/env bash
# Installs BeatMe on a server prepared by bootstrap.sh. Run as root:
#   sudo bash install.sh beatme.example.com [wallet-node-count]
# Clones and builds the app, sets up the Fiber nodes, writes /etc/beatme/api.env with fresh
# secrets, and installs the Caddy site and the systemd services. Safe to run again: existing
# keys, secrets and settings are kept.
set -euo pipefail
[ "$(id -u)" -eq 0 ] || { echo "Run as root (sudo)."; exit 1; }
DOMAIN="${1:?Usage: sudo bash install.sh <domain> [wallet-node-count]}"
WALLETS="${2:-12}"
REPO="${BEATME_REPO:-https://github.com/daodudestiny56-netizen/beatme.git}"
APP=/opt/beatme
ENV_FILE=/etc/beatme/api.env

as_beatme() { sudo -u beatme -H env FIBER_WALLETS="$WALLETS" bash -lc "cd $APP && $1"; }

echo "== code"
if [ ! -d "$APP/.git" ]; then
  sudo -u beatme -H git clone "$REPO" "$APP"
else
  as_beatme "git pull --ff-only"
fi

echo "== dependencies and build"
as_beatme "pnpm install --frozen-lockfile"
as_beatme "VITE_STORE_API_URL=/api pnpm -r build"

echo "== Fiber nodes: a hub and $WALLETS wallets"
as_beatme "pnpm fiber download"
as_beatme "pnpm fiber setup"
FIBER_ENV="$APP/infra/fiber/.env"
if grep -q '^FIBER_WALLETS=' "$FIBER_ENV"; then
  sed -i "s/^FIBER_WALLETS=.*/FIBER_WALLETS=$WALLETS/" "$FIBER_ENV"
else
  echo "FIBER_WALLETS=$WALLETS" >> "$FIBER_ENV"
fi
SERVER_ENV="$(as_beatme "pnpm --silent fiber server-env")"
WALLET_NODES="$(printf '%s\n' "$SERVER_ENV" | sed -n 's/^WALLET_NODES=//p')"
SHOP_FIBER_RPC_URL="$(printf '%s\n' "$SERVER_ENV" | sed -n 's/^SHOP_FIBER_RPC_URL=//p')"
[ -n "$WALLET_NODES" ] || { echo "Could not read the wallet node list."; exit 1; }
[ -n "$SHOP_FIBER_RPC_URL" ] || { echo "Could not read the shop node URL."; exit 1; }

echo "== API settings"
if [ ! -f "$ENV_FILE" ]; then
  sed -e "s|__DOMAIN__|$DOMAIN|" \
    -e "s|__DB_PASSWORD__|$(cat /etc/beatme/db-password)|" \
    -e "s|__PREIMAGE_KEY__|$(openssl rand -hex 32)|" \
    -e "s|__TREASURY_KEY__|$(openssl rand -hex 32)|" \
    -e "s|__WALLET_NODES__|$WALLET_NODES|" \
    -e "s|__SHOP_FIBER_RPC_URL__|$SHOP_FIBER_RPC_URL|" \
    "$APP/deploy/env.production.example" > "$ENV_FILE"
  echo "Wrote $ENV_FILE with new secrets."
else
  sed -i "s|^WALLET_NODES=.*|WALLET_NODES=$WALLET_NODES|" "$ENV_FILE"
  if grep -q '^SHOP_FIBER_RPC_URL=' "$ENV_FILE"; then
    sed -i "s|^SHOP_FIBER_RPC_URL=.*|SHOP_FIBER_RPC_URL=$SHOP_FIBER_RPC_URL|" "$ENV_FILE"
  else
    echo "SHOP_FIBER_RPC_URL=$SHOP_FIBER_RPC_URL" >> "$ENV_FILE"
  fi
  echo "Kept $ENV_FILE; refreshed its wallet node list."
fi
chown root:beatme "$ENV_FILE"
chmod 640 "$ENV_FILE"

echo "== Caddy and services"
sed "s|__DOMAIN__|$DOMAIN|" "$APP/deploy/Caddyfile" > /etc/caddy/Caddyfile
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
install -m 644 "$APP"/deploy/systemd/*.service "$APP"/deploy/systemd/*.timer /etc/systemd/system/
chmod 755 "$APP"/deploy/*.sh
systemctl daemon-reload
systemctl enable beatme-fiber beatme-api beatme-backup.timer
systemctl start beatme-backup.timer
systemctl reload-or-restart caddy

NEEDED=$((1200 * (WALLETS + 1) + 200))
echo
echo "Installed. What is left is funding, which needs the public faucet: https://faucet.nervos.org"
echo
echo " 1. Fund the Fiber treasury (its address was printed by 'pnpm fiber setup' above)"
echo "    with about $NEEDED testnet CKB, then:"
echo "      sudo -u beatme -H bash -lc 'cd $APP && pnpm fiber fund'"
echo " 2. Start the nodes and open the channels:"
echo "      sudo systemctl start beatme-fiber"
echo "      sudo -u beatme -H bash -lc 'cd $APP && pnpm fiber channels'"
echo " 3. Start the API:"
echo "      sudo systemctl start beatme-api"
echo " 4. Fund the withdrawals and deposits treasury (TREASURY_PRIVATE_KEY in $ENV_FILE)."
echo "    Its address: sudo bash $APP/deploy/treasury-address.sh"
echo " 5. Check everything:"
echo "      sudo bash $APP/deploy/healthcheck.sh $DOMAIN"
