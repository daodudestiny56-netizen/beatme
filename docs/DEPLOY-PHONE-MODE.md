# Free phone-mode deployment

Phone mode can run without BeatMe's hosted server, database or wallet nodes:

- **Web app and referee:** one Vercel deployment; the app is static and the referee is an Edge
  Function.
- **Player discovery and game events:** public Nostr relays.
- **Fiber node:** each player's browser.

This deploys `/play`; the hosted `/app` backend still requires persistent infrastructure.
The app and referee use CKB testnet and depend on public services, so availability is not
guaranteed.

## Deploy

The Vercel project should use the repository root. `vercel.json` provides the install and build
commands, static output directory, SPA fallback, and cross-origin isolation headers required by
the in-browser Fiber node. The referee is exposed under `/api/referee`, on the same origin as the
app.

Create a persistent 32-byte random secret:

```sh
openssl rand -hex 32
```

In Vercel, add the output as the `REFEREE_SECRET` Production environment variable. Keep the same
value across deployments while any games are active.

Set `VITE_REFEREE_URL` to the production app URL with `/api/referee` appended, for example
`https://beatme.vercel.app/api/referee`. Then deploy the project to Production.

Check the referee with `https://<app-url>/api/referee/health`, then open `https://<app-url>/play`
on an HTTPS browser and verify that the Fiber node can start.

To redeploy this project from the repository root after changing code, run:

```sh
vercel deploy --prod --project beatme-phone-mode
```

Git-based automatic deployments are optional; connect the repository in Vercel after the
deployment configuration has been committed.

## Optional Cloudflare Worker

The referee's Fetch handler can alternatively run as a Cloudflare Worker using
`apps/referee/wrangler.toml`. Set `REFEREE_SECRET`, deploy with Wrangler, and set
`VITE_REFEREE_URL` to the Worker URL. This is not needed for the single-platform Vercel setup.

The `/` landing page remains available; the PWA starts at `/play`.

## Limits

- Vercel and Cloudflare free-plan quotas and policies can change.
- Public Nostr relays, public CKB RPC and Fiber testnet nodes are third-party dependencies.
- Players must keep their browser tab open while their personal Fiber node is in use.
- Closing the tab stops its JavaScript node; mobile browsers may also suspend a background tab.
  A PWA service worker cannot guarantee that the node keeps running.
- Fiber channel-state recovery after an unexpected browser shutdown is not reliable yet. This
  deployment is for testnet only; do not use it to hold real funds.
- This setup does not deploy the hosted API, WebSocket server, database, or custodial wallets.
