import { existsSync } from "node:fs";

import { buildApp } from "./app.js";
import { loadConfig } from "./config.js";
import { connectDatabase } from "./db/client.js";
import { pruneExpiredAuth } from "./auth/sessions.js";
import { fiberDirectory, syncWalletNodes } from "./fiber/nodes.js";

async function main() {
  if (existsSync(".env")) process.loadEnvFile(".env");
  const config = loadConfig();
  const database = await connectDatabase(config.DATABASE_URL);
  const fiber = fiberDirectory(config);
  const app = await buildApp({ config, db: database.db, fiber });
  await syncWalletNodes(database.db, fiber, config.WALLET_NODES, app.log);
  const recovered = await app.bounties.recover();
  app.log.info(recovered, "bounty recovery finished");
  app.log.info({ games: await app.games.resume() }, "open games resumed");
  // Expire unaccepted bounties every minute.
  const sweeper = setInterval(() => {
    pruneExpiredAuth(database.db).catch((error: unknown) =>
      app.log.error({ err: error }, "auth cleanup failed"),
    );
    app.bounties
      .retryPayouts()
      .catch((error: unknown) => app.log.error({ err: error }, "payout retry failed"));
    app.wallet
      .reconcileWithdrawals()
      .catch((error: unknown) => app.log.error({ err: error }, "withdrawal reconcile failed"));
    app.bounties
      .retryStuckLocks()
      .catch((error: unknown) => app.log.error({ err: error }, "lock retry failed"));
    app.bounties
      .expireStale()
      .catch((error: unknown) => app.log.error({ err: error }, "expiry sweep failed"));
  }, 60_000);
  sweeper.unref();
  // Hourly: give idle, empty wallet nodes back to the pool.
  const nodeReclaimer = setInterval(() => {
    app.wallet
      .releaseIdleNodes()
      .then((released) => released > 0 && app.log.info({ released }, "idle wallet nodes released"))
      .catch((error: unknown) => app.log.error({ err: error }, "node reclaim failed"));
  }, 60 * 60_000);
  nodeReclaimer.unref();
  // Credit on-chain deposits: one pass at a time, never overlapping.
  let depositsRunning = false;
  const depositWatcher = setInterval(() => {
    if (!app.deposits || depositsRunning) return;
    depositsRunning = true;
    app.deposits
      .checkAll()
      .catch((error: unknown) => app.log.error({ err: error }, "deposit pass failed"))
      .finally(() => (depositsRunning = false));
  }, config.DEPOSIT_SCAN_SECONDS * 1000);
  depositWatcher.unref();

  const shutdown = async (signal: string) => {
    app.log.info(`${signal} received, shutting down`);
    await app.close();
    await database.close();
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  await app.listen({ host: config.HOST, port: config.PORT });
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
}
