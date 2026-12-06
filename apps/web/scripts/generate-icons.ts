/**
 * Generates every app icon from public/favicon.svg with sharp:
 *   pnpm --filter @beatme/web icons
 * The artwork stays inside the central 80% circle, so the same image is also a valid
 * maskable icon (Android crops it to any shape).
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

const svg = readFileSync(fileURLToPath(new URL("../public/favicon.svg", import.meta.url)));
const out = (name: string) => fileURLToPath(new URL(`../public/icons/${name}`, import.meta.url));

const sizes: [string, number][] = [
  ["icon-192.png", 192],
  ["icon-512.png", 512],
  ["maskable-512.png", 512],
  ["apple-touch-icon.png", 180],
  ["favicon-32.png", 32],
];

for (const [name, size] of sizes) {
  // iOS and maskable icons must be opaque, so flatten onto black.
  await sharp(svg, { density: 512 })
    .resize(size, size)
    .flatten({ background: "#000000" })
    .png({ compressionLevel: 9 })
    .toFile(out(name));
  console.log(`icons/${name} (${size}px)`);
}
