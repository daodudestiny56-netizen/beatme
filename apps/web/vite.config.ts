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
  // Phone mode runs a Fiber node in the page (fiber-js), which shares memory between workers:
  // browsers allow SharedArrayBuffer only on cross-origin isolated pages.
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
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
        start_url: process.env.VITE_APP_MODE === "hosted" ? "/app" : "/play",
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
          {
            name: "Games",
            url: process.env.VITE_APP_MODE === "hosted" ? "/app" : "/play",
            icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
          },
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
          // Phone mode's Fiber node: only players who open phone mode download it.
          "**/fiber-node-*.js",
        ],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith("/assets/fiber-node-"),
            handler: "CacheFirst",
            options: { cacheName: "fiber-node", expiration: { maxEntries: 2 } },
          },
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
  build: {
    target: "es2022",
    rollupOptions: {
      output: {
        // A stable name for phone mode's 16 MB Fiber node, so the service worker can leave it out
        // of the precache and cache it on first use instead.
        chunkFileNames: (chunk) =>
          chunk.moduleIds.some((id) => id.includes("@nervosnetwork/fiber-js"))
            ? "assets/fiber-node-[hash].js"
            : "assets/[name]-[hash].js",
      },
    },
  },
  // fiber-js ships its WebAssembly inside workers; let Vite serve it as is.
  optimizeDeps: { exclude: ["@nervosnetwork/fiber-js"] },
  worker: { format: "es" },
  server: { proxy, headers: securityHeaders },
  preview: { proxy, headers: securityHeaders },
});
