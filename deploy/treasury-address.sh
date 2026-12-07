#!/usr/bin/env bash
# Prints the address of the withdrawals and deposits treasury (TREASURY_PRIVATE_KEY in
# /etc/beatme/api.env), so it can be funded from https://faucet.nervos.org. Run as root:
#   sudo bash /opt/beatme/deploy/treasury-address.sh
set -euo pipefail
sudo -u beatme -H bash -lc \
  "cd /opt/beatme/apps/server && node --env-file=/etc/beatme/api.env --import tsx scripts/treasury-address.ts"
