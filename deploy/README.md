# Deploying BeatMe

One server runs the web app, API and game server, PostgreSQL, and the CKB testnet Fiber nodes: a hub, a pool of hosted wallet nodes, and a separate shop merchant node. Caddy sits in front and handles HTTPS automatically.

```
              https://your-domain
                      │
                 ┌────▼────┐   static files: apps/web/dist
   Internet ───► │  Caddy  │
                 └────┬────┘   /api/* (REST + WebSocket), /api stripped
                      │
               127.0.0.1:4000  beatme-api (Node.js)  ──► PostgreSQL (local)
                      │
             Fiber RPC, localhost only
                      │
       hub :8227 ◄──channels──► wallet-1 … wallet-N
          └────────channels──► shop :8837            (beatme-fiber)
```

Only ports 22, 80 and 443 are open. The API, the database and every Fiber RPC port listen on localhost.

## 1. Get a server and a domain

|        | Recommended                                                                                                                                |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Server | Ubuntu 24.04, 2–4 vCPU, **4 GB RAM** or more, 40 GB disk. Any provider works: DigitalOcean, Vultr, Contabo, Hetzner (about $10–25 a month) |
| Domain | Any domain or subdomain, e.g. `beatme.yourname.com`                                                                                        |
| DNS    | An **A record** pointing the domain at the server's IP. Create it first: Caddy needs it to get the certificate                             |

Each Fiber node uses roughly 50–100 MB of memory, so 12 wallet nodes, the hub, the shop node, PostgreSQL and the API fit comfortably in 4 GB.

## 2. Prepare the server (once)

SSH in as root (or a sudo user) and run:

```sh
curl -fsSL https://raw.githubusercontent.com/daodudestiny56-netizen/beatme/main/deploy/bootstrap.sh | sudo bash
```

This installs Node.js 24, pnpm, PostgreSQL, Caddy, a firewall, automatic security updates and 2 GB of swap, and creates the `beatme` user and database. It takes about five minutes and is safe to run again.

## 3. Install BeatMe

```sh
sudo -u beatme -H git clone https://github.com/daodudestiny56-netizen/beatme.git /opt/beatme
sudo bash /opt/beatme/deploy/install.sh beatme.yourname.com 12
```

The last number is how many wallet nodes to run (default 12). Each player who receives a bounty needs one, and idle, empty nodes go back to the pool every hour, so 12 covers a busy demo.

`install.sh` builds the app, downloads the pinned Fiber binary (v0.10.1, checked by SHA-256), and creates the wallet and merchant node keys. It also writes `/etc/beatme/api.env` with fresh secrets and the dedicated `SHOP_FIBER_RPC_URL`, then installs the Caddy site and services. It prints the Fiber treasury address. Keep that output.

## 4. Fund it from the faucet

Everything is testnet, so funding comes free from **https://faucet.nervos.org**.

1. **The Fiber nodes.** Send testnet CKB to the treasury address printed by `install.sh`. It needs `1,200 × (wallets + 1) + 200` CKB, including one dedicated shop node: about **15,800 CKB for 12 wallets** (8 wallets: about 11,000). The faucet gives a fixed amount per claim, so this may take a few claims. Then:

   ```sh
   sudo -u beatme -H bash -lc 'cd /opt/beatme && pnpm fiber fund'
   sudo systemctl start beatme-fiber
   sudo -u beatme -H bash -lc 'cd /opt/beatme && pnpm fiber channels'
   ```

   `channels` opens one channel from each wallet and the shop merchant node to the hub; it waits for each funding transaction, so it takes a few minutes.

2. **Start the API:**

   ```sh
   sudo systemctl start beatme-api
   ```

3. **The withdrawals and deposits treasury.** This is a separate key (`TREASURY_PRIVATE_KEY` in `/etc/beatme/api.env`). Print its address, then send it 1,000+ testnet CKB:

   ```sh
   sudo bash /opt/beatme/deploy/treasury-address.sh
   ```

## 5. Check it

```sh
sudo bash /opt/beatme/deploy/healthcheck.sh beatme.yourname.com
```

It checks every service, the API and database, HTTPS, the web app, the security headers, the wallet node pool, and every Fiber channel. Then open `https://beatme.yourname.com`, choose **Use a test wallet**, claim test CKB and post a bounty.

## Testnet cosmetic shop

The phone-mode shop is testnet-only. It needs this persistent merchant node and the server-side invoice/verification API; it cannot work offline and is not a real-money store. The API migration runs automatically when the server starts.

If phone mode is hosted on a different origin (for example, Vercel):

1. Set `WEB_ORIGIN` in `/etc/beatme/api.env` to a comma-separated exact-origin allowlist, including both the VPS site and the production phone-mode origin. Do not use wildcard origins.
2. Set `VITE_STORE_API_URL` in the phone-mode host's production environment to `https://beatme.yourname.com/api`, then rebuild and redeploy the PWA.
3. Restart the API after changing `WEB_ORIGIN`. Verify the shop API and CORS preflight from the configured phone-mode origin.

For the app served by this VPS, the shop uses the same-origin `/api` proxy automatically. The merchant node's private keys and RPC remain on the server; do not expose its RPC port publicly.

## Running it

| Task                        | Command                                                                  |
| --------------------------- | ------------------------------------------------------------------------ |
| Deploy the latest `main`    | `sudo bash /opt/beatme/deploy/update.sh`                                 |
| API logs                    | `journalctl -u beatme-api -f`                                            |
| Fiber logs                  | `tail -f /opt/beatme/infra/fiber/nodes/hub/fnn.log` (or `wallet-3`, ...) |
| Fiber balances and channels | `sudo -u beatme -H bash -lc 'cd /opt/beatme && pnpm fiber status'`       |
| Restart                     | `sudo systemctl restart beatme-api` (the Fiber nodes rarely need it)     |
| Settings                    | `sudo nano /etc/beatme/api.env`, then restart `beatme-api`               |
| Run a backup now            | `sudo systemctl start beatme-backup`                                     |

**Backups** run every night at 03:30 into `/var/backups/beatme`, kept for 14 days: a database dump, the API settings, and the Fiber node keys and state. **Copy them off the server** regularly (e.g. `scp` or `rclone`). Without the node keys, funds in the channels can't be recovered.

**Restoring the database:** `sudo -u postgres pg_restore --clean --if-exists -d beatme /var/backups/beatme/db-<stamp>.dump`, then restart `beatme-api`.

**More wallet nodes later:** rerun `install.sh` with a higher number, fund the extra amount, run `pnpm fiber fund` and `pnpm fiber channels`, then restart `beatme-fiber` and `beatme-api`. Existing nodes and keys are kept.

## Never change

- `PREIMAGE_KEY` while any bounty is open: it decrypts every bounty's secret.
- The node keys in `/opt/beatme/infra/fiber/nodes`: they own the channel funds.

## Troubleshooting

| Symptom                                           | Likely cause                                                                                          |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Caddy can't get a certificate                     | The A record doesn't point at this server yet, or ports 80/443 are blocked by the provider's firewall |
| `healthcheck` says wallet nodes aren't registered | `beatme-fiber` wasn't running when the API started: `sudo systemctl restart beatme-api`               |
| "No wallet available" in the app                  | All wallet nodes are in use. Add nodes (see above)                                                    |
| A Fiber node keeps restarting                     | Check its `fnn.log`. Usually unfunded: run `pnpm fiber status`, then `pnpm fiber fund`                |
| Withdrawals fail                                  | The withdrawals treasury is empty: fund it (step 4.3)                                                 |
