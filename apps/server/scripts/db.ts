/**
 * Runs a real PostgreSQL 17 server for local development, without Docker, using the
 * embedded-postgres binaries. Data lives in apps/server/.pg-data (git-ignored).
 *
 *   pnpm --filter @beatme/server db:start     (keep it running; Ctrl+C stops it)
 */
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import EmbeddedPostgres from "embedded-postgres";

const DATA_DIR = fileURLToPath(new URL("../.pg-data", import.meta.url));
const PORT = Number(process.env.PG_PORT ?? 5433);
const USER = "beatme";
const PASSWORD = "beatme-dev";
const DATABASE = "beatme";

const postgres = new EmbeddedPostgres({
  databaseDir: DATA_DIR,
  user: USER,
  password: PASSWORD,
  port: PORT,
  persistent: true,
  onLog: () => undefined,
});

if (!existsSync(DATA_DIR)) {
  console.log(`Creating a new database cluster in ${DATA_DIR}`);
  await postgres.initialise();
}
await postgres.start();
try {
  await postgres.createDatabase(DATABASE);
} catch {
  // The database already exists.
}

console.log(`PostgreSQL is running.
  DATABASE_URL=postgres://${USER}:${PASSWORD}@127.0.0.1:${PORT}/${DATABASE}
Press Ctrl+C to stop.`);

const stop = async () => {
  await postgres.stop();
  process.exit(0);
};
process.on("SIGINT", () => void stop());
process.on("SIGTERM", () => void stop());
