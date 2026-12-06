import { defineConfig } from "drizzle-kit";

// `pnpm --filter @beatme/server db:generate` turns schema changes into a new SQL migration.
// Migrations are committed and applied automatically when the server starts.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
});
