import react from "@vitejs/plugin-react";
import { defaultClientConditions, defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  // Use workspace packages' TypeScript source directly (see the root vitest.config.ts).
  resolve: { conditions: ["@beatme/source", ...defaultClientConditions] },
});
