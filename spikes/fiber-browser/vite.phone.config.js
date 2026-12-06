import { defineConfig } from "vite";
import base from "./vite.config.js";

// A static build of the phone check only: `vite preview` then serves just these files.
export default defineConfig({
  ...base,
  build: { outDir: "dist-phone", rollupOptions: { input: "phone.html" }, target: "es2022" },
  // Only the temporary Cloudflare tunnel may reach the preview server.
  preview: { ...base.preview, allowedHosts: [".trycloudflare.com"] },
});
