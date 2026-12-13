import { defaultClientConditions, defaultServerConditions } from "vite";
import { defineConfig } from "vitest/config";

// Workspace packages export their TypeScript source under the "@beatme/source"
// condition, so tests run against src/ without building dependencies first.
const SOURCE_CONDITION = "@beatme/source";

export default defineConfig({
  resolve: { conditions: [SOURCE_CONDITION, ...defaultClientConditions] },
  ssr: { resolve: { conditions: [SOURCE_CONDITION, ...defaultServerConditions] } },
  test: {
    // PGlite databases boot in each server test file; give setup room while game fuzzing runs.
    hookTimeout: 60_000,
    projects: [
      { extends: true, test: { name: "shared", root: "packages/shared", environment: "node" } },
      { extends: true, test: { name: "engine", root: "packages/engine", environment: "node" } },
      { extends: true, test: { name: "games", root: "packages/games", environment: "node" } },
      { extends: true, test: { name: "p2p", root: "packages/p2p", environment: "node" } },
      { extends: true, test: { name: "server", root: "apps/server", environment: "node" } },
      { extends: true, test: { name: "referee", root: "apps/referee", environment: "node" } },
      { extends: true, test: { name: "web", root: "apps/web", environment: "node" } },
    ],
  },
});
