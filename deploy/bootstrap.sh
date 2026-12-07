#!/usr/bin/env bash
# One-time preparation of a fresh Ubuntu 24.04 server for BeatMe. Run as root:
#   curl -fsSL https://raw.githubusercontent.com/daodudestiny56-netizen/beatme/main/deploy/bootstrap.sh | sudo bash
# Installs Node.js 24, pnpm, PostgreSQL, Caddy, a firewall and swap, and creates the beatme user
# and database. Safe to run again.
set -euo pipefail
[ "$(id -u)" -eq 0 ] || { echo "Run as root (sudo)."; exit 1; }
export DEBIAN_FRONTEND=noninteractive

echo "== packages"
apt-get update -y
apt-get upgrade -y
apt-get install -y curl git ufw fail2ban unattended-upgrades gnupg ca-certificates \
  debian-keyring debian-archive-keyring apt-transport-https postgresql openssl

echo "== Node.js 24 and pnpm"
if ! node --version 2>/dev/null | grep -q '^v24\.'; then
  curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
  apt-get install -y nodejs
fi
npm install -g pnpm@11.17.0

echo "== Caddy"
if ! command -v caddy >/dev/null; then
  curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/gpg.key \
    | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt \
    > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -y
  apt-get install -y caddy
fi

echo "== swap (builds need memory on small servers)"
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "== firewall: SSH, HTTP and HTTPS only (Fiber and the API stay on localhost)"
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

echo "== beatme user and folders"
id beatme >/dev/null 2>&1 || useradd --system --create-home --home-dir /var/lib/beatme --shell /bin/bash beatme
mkdir -p /opt/beatme /etc/beatme /var/backups/beatme /var/log/caddy
chown beatme:beatme /opt/beatme /var/backups/beatme
chown root:beatme /etc/beatme
chmod 750 /etc/beatme /var/backups/beatme

echo "== PostgreSQL role and database"
if [ ! -f /etc/beatme/db-password ]; then
  openssl rand -hex 24 > /etc/beatme/db-password
  chown root:beatme /etc/beatme/db-password
  chmod 640 /etc/beatme/db-password
fi
DB_PASSWORD="$(cat /etc/beatme/db-password)"
if sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname = 'beatme'" | grep -q 1; then
  sudo -u postgres psql -q -c "ALTER ROLE beatme WITH LOGIN PASSWORD '${DB_PASSWORD}'"
else
  sudo -u postgres psql -q -c "CREATE ROLE beatme WITH LOGIN PASSWORD '${DB_PASSWORD}'"
fi
if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname = 'beatme'" | grep -q 1; then
  sudo -u postgres createdb -O beatme beatme
fi

systemctl enable --now postgresql fail2ban unattended-upgrades
echo
echo "Server ready. Next, see deploy/README.md step 3 (install.sh)."
