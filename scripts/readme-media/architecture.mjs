/**
 * Draws docs/media/architecture.svg: the server-backed (/app) architecture diagram for the README.
 * Rendered as a static SVG so GitHub displays it reliably without depending on Mermaid viewscreen.
 *
 *   node scripts/readme-media/architecture.mjs
 */
import { writeFileSync } from "node:fs";

const W = 1020;
const H = 450;
const INK = "#08080a";
const PANEL = "#0d0e11";
const CARD = "#131418";
const LINE = "#2e2e33";
const MINT = "#18efb1";
const MINT_DIM = "rgba(24, 239, 177, 0.35)";
const TEXT = "#ececee";
const MUTED = "#a1a1aa";

function groupBox(x, y, w, h, title, accent = false) {
  return `<g>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16" fill="${PANEL}" stroke="${accent ? MINT_DIM : LINE}" stroke-width="1.5"/>
  <text x="${x + 16}" y="${y + 24}" font-size="11" font-weight="700" letter-spacing="0.6" fill="${accent ? MINT : MUTED}">${title}</text>
</g>`;
}

function card(x, y, w, h, title, sub, opts = {}) {
  const stroke = opts.mint ? MINT_DIM : LINE;
  const dash = opts.dashed ? ' stroke-dasharray="5 5"' : "";
  const titleColor = opts.mint ? MINT : TEXT;
  const titleY = sub ? y + h / 2 - 5 : y + h / 2 + 5;
  return `<g>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${CARD}" stroke="${stroke}" stroke-width="1.5"${dash}/>
  <text x="${x + w / 2}" y="${titleY}" text-anchor="middle" font-size="14" font-weight="700" fill="${titleColor}">${title}</text>
  ${sub ? `<text x="${x + w / 2}" y="${y + h / 2 + 15}" text-anchor="middle" font-size="11.5" fill="${MUTED}">${sub}</text>` : ""}
</g>`;
}

function dbCard(x, y, w, h, title, sub, opts = {}) {
  const stroke = opts.mint ? MINT_DIM : LINE;
  return `<g>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="${CARD}" stroke="${stroke}" stroke-width="1.5"/>
  <path d="M ${x + 10} ${y + 13} Q ${x + w / 2} ${y + 19} ${x + w - 10} ${y + 13}" fill="none" stroke="${stroke}" stroke-width="1.2"/>
  <text x="${x + w / 2}" y="${y + h / 2 + 3}" text-anchor="middle" font-size="14" font-weight="700" fill="${TEXT}">${title}</text>
  <text x="${x + w / 2}" y="${y + h / 2 + 21}" text-anchor="middle" font-size="11.5" fill="${MUTED}">${sub}</text>
</g>`;
}

function labelPill(x, y, lines, color = MUTED) {
  const lineH = 14;
  const textW = Math.max(...lines.map((l) => l.length)) * 6.2 + 18;
  const boxH = lines.length * lineH + 8;
  const textSvg = lines
    .map(
      (line, i) =>
        `<text x="${x}" y="${y - ((lines.length - 1) * lineH) / 2 + i * lineH + 4}" text-anchor="middle" font-size="11" font-weight="600" fill="${color}">${line}</text>`,
    )
    .join("\n  ");
  return `<g>
  <rect x="${x - textW / 2}" y="${y - boxH / 2}" width="${textW}" height="${boxH}" rx="6" fill="${INK}" stroke="${LINE}" stroke-width="1"/>
  ${textSvg}
</g>`;
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Segoe UI, Helvetica, Arial, sans-serif">
<title>BeatMe server-backed architecture (/app, not in public Vercel deployment)</title>
<defs>
  <marker id="arr" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
    <path d="M 1 1.5 L 9 5 L 1 8.5 z" fill="${MUTED}"/>
  </marker>
  <marker id="arr-mint" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
    <path d="M 1 1.5 L 9 5 L 1 8.5 z" fill="${MINT}"/>
  </marker>
</defs>

<rect width="${W}" height="${H}" rx="20" fill="${INK}"/>
<text x="24" y="34" font-size="12.5" font-weight="700" letter-spacing="1.4" fill="${MUTED}">SERVER-BACKED ARCHITECTURE (/app · NOT IN PUBLIC DEPLOYMENT)</text>

${groupBox(24, 52, 196, 278, "PLAYER'S PHONE OR LAPTOP")}
${card(40, 88, 164, 66, "BeatMe PWA", "React · Vite · Tailwind", { mint: true })}
${card(40, 238, 164, 62, "Future: JoyID passkey", "", { dashed: true })}

${groupBox(288, 52, 340, 278, "SERVER-BACKED APP CODE · NODE.JS")}
${card(304, 88, 158, 66, "Fastify REST API", "auth · wallet · bounties")}
${card(304, 238, 158, 66, "Game server", "WebSocket · referee")}
${dbCard(488, 156, 124, 70, "PostgreSQL", "Drizzle")}
${card(488, 246, 124, 64, "Game modules", "10 games, 1 API")}

${groupBox(810, 52, 186, 242, "FIBER · CKB TESTNET", true)}
${card(826, 88, 154, 56, "Hub node", "", { mint: true })}
${card(826, 208, 154, 66, "Hosted wallet nodes", "one per player")}

${dbCard(818, 332, 170, 74, "CKB testnet", "deposits · withdrawals", { mint: true })}

<!-- Phone internal -->
<path d="M 122 238 L 122 159" fill="none" stroke="${MUTED}" stroke-width="1.6" stroke-dasharray="4 4" marker-end="url(#arr)"/>
${labelPill(122, 196, ["signs sign-in message"])}

<!-- PWA to API & WS -->
<path d="M 204 114 L 299 114" fill="none" stroke="${MINT}" stroke-width="2" marker-end="url(#arr-mint)"/>
${labelPill(254, 114, ["HTTPS /api"], MINT)}

<path d="M 204 138 C 252 138 252 271 299 271" fill="none" stroke="${MINT}" stroke-width="2" marker-end="url(#arr-mint)"/>
${labelPill(254, 212, ["WebSocket"], MINT)}

<!-- Server internal -->
<path d="M 462 146 L 484 176" fill="none" stroke="${MUTED}" stroke-width="1.7" marker-end="url(#arr)"/>
<path d="M 462 248 L 484 212" fill="none" stroke="${MUTED}" stroke-width="1.7" marker-end="url(#arr)"/>
<path d="M 462 278 L 484 278" fill="none" stroke="${MUTED}" stroke-width="1.7" marker-end="url(#arr)"/>

<!-- API to Hub, Wallets, CKB -->
<path d="M 462 104 L 821 104" fill="none" stroke="${MUTED}" stroke-width="1.7" marker-end="url(#arr)"/>
<path d="M 462 124 L 724 124 L 724 241 L 821 241" fill="none" stroke="${MINT}" stroke-width="2" marker-end="url(#arr-mint)"/>
${labelPill(724, 184, ["Fiber RPC: hold invoices,", "settle, cancel"], MINT)}

<!-- Hub <-> Wallets -->
<path d="M 903 150 L 903 202" fill="none" stroke="${MINT}" stroke-width="2" marker-start="url(#arr-mint)" marker-end="url(#arr-mint)"/>

<!-- API to CKB testnet -->
<path d="M 462 142 L 640 142 L 640 369 L 813 369" fill="none" stroke="${MUTED}" stroke-width="1.7" marker-end="url(#arr)"/>
${labelPill(724, 369, ["CCC SDK"], TEXT)}

<text x="24" y="430" font-size="11.5" fill="${MUTED}">Public Vercel deployment (/play) uses browser-run Fiber nodes, public Nostr relays, and a stateless Edge Function instead of this hosted stack.</text>
</svg>
`;

writeFileSync(new URL("../../docs/media/architecture.svg", import.meta.url), svg);
console.log(`architecture.svg, ${svg.length} bytes`);
