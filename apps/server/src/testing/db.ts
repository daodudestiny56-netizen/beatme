import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

import { MIGRATIONS_FOLDER, type Database } from "../db/client.js";
import * as schema from "../db/schema.js";

/**
 * A fresh in-memory Postgres (PGlite, Postgres compiled to WebAssembly) with every migration
 * applied. Each test file gets its own, so tests never share data and need nothing installed.
 */
export async function createTestDatabase(): Promise<Database> {
  const client = new PGlite();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return { db, close: () => client.close() };
}
