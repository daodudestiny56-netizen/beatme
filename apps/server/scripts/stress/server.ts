/**
 * The real BeatMe server, built for a load test:
 * - a fresh `beatme_stress` database on the local PostgreSQL (dropped and recreated each run);
 * - the in-memory Fiber network from the tests, with one hosted wallet node per virtual user, so
 *   bounties lock, settle and release through the real referee code without testnet nodes;
 * - production settings (JSON logs at warn, the per-IP rate limit on, TRUST_PROXY so each virtual
 *   user can arrive from its own IP like it would behind a load balancer);
 * - GET /__stress/metrics: memory, CPU, event-loop delay and open sockets, sampled by the load
 *   generator.
 *
 *   pnpm --filter @beatme/server stress:server      (then, in another terminal, stress:load)
 */
import { randomBytes } from "node:crypto";
import { monitorEventLoopDelay, performance } from "node:perf_hooks";

import pg from "pg";

import { buildApp } from "../../src/app.js";
import { loadConfig } from "../../src/config.js";
import { connectDatabase } from "../../src/db/client.js";
import { walletNodes } from "../../src/db/schema.js";
import { FakeFiberNetwork } from "../../src/testing/fake-fiber.js";

const PORT = Number(process.env.STRESS_PORT ?? 4100);
const WALLETS = Number(process.env.STRESS_WALLETS ?? 100_000);
const ADMIN_URL =
  process.env.STRESS_ADMIN_DATABASE_URL ?? "postgres://beatme:beatme-dev@127.0.0.1:5433/beatme";
const DATABASE = "beatme_stress";
const CKB = 100_000_000n;

// 1. A fresh database.
const admin = new pg.Client({ connectionString: ADMIN_URL });
await admin.connect();
await admin.query(`DROP DATABASE IF EXISTS ${DATABASE} WITH (FORCE)`);
await admin.query(`CREATE DATABASE ${DATABASE}`);
await admin.end();
const databaseUrl = new URL(ADMIN_URL);
databaseUrl.pathname = `/${DATABASE}`;

const config = loadConfig({
  NODE_ENV: "production",
  LOG_LEVEL: "warn",
  PORT: String(PORT),
  DATABASE_URL: databaseUrl.href,
  PREIMAGE_KEY: randomBytes(32).toString("hex"),
  TRUST_PROXY: "true",
  RATE_LIMIT_PER_MINUTE: process.env.RATE_LIMIT_PER_MINUTE ?? "300",
  FAUCET_COOLDOWN_MINUTES: "0",
});
const database = await connectDatabase(config.DATABASE_URL);

// 2. The simulated Fiber network: a hub and one wallet node per virtual user.
const fiber = new FakeFiberNetwork(100_000_000n * CKB);
const started = performance.now();
const BATCH = 5_000;
for (let from = 0; from < WALLETS; from += BATCH) {
  const rows = [];
  for (let i = from; i < Math.min(from + BATCH, WALLETS); i++) {
    const rpcUrl = `http://fake-wallet-${i}`;
    const { pubkey } = await fiber.addNode(`wallet-${i}`, rpcUrl, 0n).nodeInfo();
    rows.push({ name: `wallet-${i}`, rpcUrl, pubkey });
  }
  await database.db.insert(walletNodes).values(rows);
}
console.log(
  `${WALLETS} simulated wallet nodes ready in ${((performance.now() - started) / 1000).toFixed(1)} s`,
);

const app = await buildApp({
  config,
  db: database.db,
  fiber,
  checkJoyIdCredential: () => Promise.resolve(false),
});

// 3. Metrics for the load generator.
const lag = monitorEventLoopDelay({ resolution: 10 });
lag.enable();
let lastCpu = process.cpuUsage();
let lastElu = performance.eventLoopUtilization();
let lastAt = performance.now();
app.get("/__stress/metrics", () => {
  const now = performance.now();
  const cpu = process.cpuUsage(lastCpu);
  const elu = performance.eventLoopUtilization(lastElu);
  const memory = process.memoryUsage();
  const sample = {
    rssMb: Math.round(memory.rss / 2 ** 20),
    heapMb: Math.round(memory.heapUsed / 2 ** 20),
    cpuCores: Number(((cpu.user + cpu.system) / 1000 / (now - lastAt)).toFixed(2)),
    eventLoopBusy: Number(elu.utilization.toFixed(2)),
    lagP99Ms: Number((lag.percentile(99) / 1e6).toFixed(1)),
    lagMaxMs: Number((lag.max / 1e6).toFixed(1)),
    websockets: app.websocketServer.clients.size,
  };
  lastCpu = process.cpuUsage();
  lastElu = performance.eventLoopUtilization();
  lastAt = now;
  lag.reset();
  return sample;
});

await app.listen({ host: "127.0.0.1", port: PORT });
console.log(`Stress server listening on http://127.0.0.1:${PORT}`);

const shutdown = async () => {
  await app.close();
  await database.close();
  process.exit(0);
};
process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
