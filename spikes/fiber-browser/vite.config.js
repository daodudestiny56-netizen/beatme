import { defineConfig } from "vite";

// fiber-js shares memory between workers (SharedArrayBuffer), which browsers only allow on
// cross-origin isolated pages.
const isolation = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
};

export default defineConfig({
  server: { headers: isolation },
  preview: { headers: isolation },
  optimizeDeps: { exclude: ["@nervosnetwork/fiber-js"] },
  worker: { format: "es" },
});
