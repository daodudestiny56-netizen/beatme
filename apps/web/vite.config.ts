import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defaultClientConditions, defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// The app talks to the API on the same origin under /api (and the live socket at /api/ws), so
// the session cookie just works. In production Caddy does this; locally Vite does.
/**
 * Headers for the web app (the production server sets the same; see docs/SECURITY.md). Above all,
 * the app may never be framed by another site, so nobody can trick a player into clicking
 * "Accept" on an invisible copy of it.
 */
const securityHeaders = {
  "Content-Security-Policy": "frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};

const API = process.env.BEATME_API ?? "http://127.0.0.1:4000";
const proxy = {
  "/api": {
    target: API,
    changeOrigin: true,
    ws: true,
    rewrite: (path: string) => path.replace(/^\/api/, ""),
  },
};

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // A new version activates on the next visit; the app checks for updates hourly.
      registerType: "autoUpdate",
      injectRegister: false,
      includeAssets: ["favicon.svg", "icons/apple-touch-icon.png", "icons/favicon-32.png"],
      manifest: {
        id: "/",
        name: "BeatMe: play for CKB bounties",
        short_name: "BeatMe",
        description:
          "Challenge anyone to chess, Ayo and 8 more games with a CKB bounty locked on Fiber. Win and get paid in seconds.",
        lang: "en",
        start_url: "/app",
        scope: "/",
        display: "standalone",
        display_override: ["standalone", "minimal-ui"],
        orientation: "portrait",
        background_color: "#000000",
        theme_color: "#000000",
        categories: ["games", "finance"],
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          {
            src: "/icons/maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
        shortcuts: [
          { name: "Games", url: "/app", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
        ],
      },
      workbox: {
        // Precache the whole app shell: code, styles, fonts and icons.
        globPatterns: ["**/*.{js,css,html,svg,png,webp,woff2,webm,mp4}"],
        // Only Latin fonts are precached. Browsers fetch other scripts' fonts (Greek, Cyrillic,
        // Vietnamese) only when a page uses them; those are cached on first use instead. Inter is
        // used only in Yoruba, Igbo and Hausa, so it is cached on first use too.
        globIgnores: [
          "**/*-{cyrillic,cyrillic-ext,greek,greek-ext,vietnamese,latin-ext}-*.woff2",
          "**/inter-*.woff2",
        ],
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.destination === "font",
            handler: "CacheFirst",
            options: { cacheName: "fonts", expiration: { maxEntries: 30 } },
          },
        ],
        navigateFallback: "/index.html",
        // Money and game state are always live: never serve the API or the socket from cache.
        navigateFallbackDenylist: [/^\/api\//, /^\/ws/],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
    }),
  ],
  // Use workspace packages' TypeScript source directly (see the root vitest.config.ts).
  resolve: { conditions: ["@beatme/source", ...defaultClientConditions] },
  build: { target: "es2022" },
  server: { proxy, headers: securityHeaders },
  preview: { proxy, headers: securityHeaders },
});
