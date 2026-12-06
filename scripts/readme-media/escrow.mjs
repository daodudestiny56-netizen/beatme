/**
 * Draws docs/media/escrow.svg: the bounty escrow as a looping animation for the README.
 * Act one, the opponent wins and is paid; act two, the challenger wins and the payment fails back.
 * GitHub shows SVG animations in READMEs but runs no script, so this is CSS keyframes only.
 *
 *   node scripts/readme-media/escrow.mjs
 */
import { writeFileSync } from "node:fs";

const SECONDS = 18;
const MINT = "#18efb1";
const INK = "#08080a";
const CARD = "#111113";
const LINE = "#2e2e33";
const TEXT = "#ececee";
const MUTED = "#a1a1aa";
const [CX, HX, OX, NY, RX, RY] = [130, 440, 750, 196, 440, 64];
const CY = NY - 62; // the height the coin travels at

let css = "";
let id = 0;
/** A class that is visible only inside the given [from, to] windows (percent of the loop). */
function windows(...spans) {
  const name = `w${id++}`;
  const stops = ["0%{opacity:0}"];
  for (const [a, b] of spans) {
    stops.push(
      `${Math.max(a - 0.01, 0)}%{opacity:0}`,
      `${a + 1}%{opacity:1}`,
      `${b - 1}%{opacity:1}`,
      `${Math.min(b, 100)}%{opacity:0}`,
    );
  }
  stops.push("100%{opacity:0}");
  css += `.${name}{opacity:0;animation:${name} ${SECONDS}s infinite linear}@keyframes ${name}{${stops.join("")}}\n`;
  return name;
}
/** A class that moves through [percent, x, y] stops. */
function path(name, stops) {
  css += `.${name}{animation:${name} ${SECONDS}s infinite ease-in-out}@keyframes ${name}{${stops
    .map(([p, x, y]) => `${p}%{transform:translate(${x}px,${y}px)}`)
    .join("")}}\n`;
  return name;
}

const node = (x, title, sub) => `
<g transform="translate(${x},${NY})">
  <rect x="-92" y="-40" width="184" height="80" rx="18" fill="${CARD}" stroke="${LINE}"/>
  <text y="-6" text-anchor="middle" font-size="17" font-weight="700" fill="${TEXT}">${title}</text>
  <text y="17" text-anchor="middle" font-size="12.5" fill="${MUTED}">${sub}</text>
</g>`;

const captions = [
  [
    [0, 12],
    [50, 62],
    "1",
    "The referee asks the opponent's node for a hold invoice. Only the referee knows the secret.",
    "new_invoice",
  ],
  [
    [12, 26],
    [62, 76],
    "2",
    "The challenger pays it through the hub. The payment is held, so the 10 CKB is locked.",
    "send_payment",
  ],
  [
    [26, 36],
    [76, 85],
    "3",
    "The game is played. The server checks every move, and nobody can touch the 10 CKB.",
    "get_invoice → Received",
  ],
  [
    [36, 50],
    null,
    "4",
    "The opponent wins. The referee reveals the secret and the payment completes.",
    "settle_invoice",
  ],
  [
    null,
    [85, 100],
    "4",
    "The challenger wins, or it's a draw. The invoice is cancelled and the payment fails back.",
    "cancel_invoice",
  ],
];
const captionSvg = captions
  .map(([a, b, n, text, rpc]) => {
    const cls = windows(...[a, b].filter(Boolean));
    return `<g class="${cls}">
  <circle cx="44" cy="300" r="13" fill="${MINT}"/><text x="44" y="304.5" text-anchor="middle" font-size="13" font-weight="800" fill="${INK}">${n}</text>
  <text x="68" y="298" font-size="15" fill="${TEXT}">${text.replace(/'/g, "&#8217;")}</text>
  <text x="68" y="320" font-size="12.5" fill="${MINT}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace">fiber rpc · ${rpc}</text>
</g>`;
  })
  .join("\n");

const coin = path("coin", [
  [0, CX, CY],
  [12, CX, CY],
  [19, HX, CY],
  [26, OX, CY],
  [49.9, OX, CY],
  [50, CX, CY],
  [62, CX, CY],
  [69, HX, CY],
  [76, OX, CY],
  [87, OX, CY],
  [91, HX, CY],
  [95, CX, CY],
  [100, CX, CY],
]);
const coinShow = windows([0, 49], [50, 100]);
const key = path("key", [
  [0, RX, RY],
  [36, RX, RY],
  [41, OX, CY],
  [100, OX, CY],
]);
const keyShow = windows([36, 42]);
const cross = path("cross", [
  [0, RX, RY],
  [85, RX, RY],
  [88, OX, CY],
  [100, OX, CY],
]);
const crossShow = windows([85, 89]);
const lock = windows([26, 38], [76, 87]);
const paid = windows([41, 50]);
const kept = windows([95, 100]);
const playing = windows([26, 36], [76, 85]);
const invoice = windows([1, 12], [51, 62]);
const pulse = windows([12, 27], [62, 77], [87, 96]);
const actA = windows([0, 50]);
const actB = windows([50, 100]);
css += `.pieces text{animation:hop 1.2s infinite ease-in-out}.pieces text:nth-child(2){animation-delay:.4s}.pieces text:nth-child(3){animation-delay:.8s}@keyframes hop{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}\n`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 340" width="880" height="340" font-family="Segoe UI, Helvetica, Arial, sans-serif">
<title>How a BeatMe bounty is held in escrow on Fiber</title>
<style>
${css}</style>
<rect width="880" height="340" rx="22" fill="${INK}"/>
<text x="32" y="38" font-size="13" font-weight="700" letter-spacing="1.5" fill="${MUTED}">A 10 CKB BOUNTY ON FIBER</text>
<text class="${actA}" x="848" y="38" text-anchor="end" font-size="13" font-weight="700" fill="${MINT}">IF THE OPPONENT WINS</text>
<text class="${actB}" x="848" y="38" text-anchor="end" font-size="13" font-weight="700" fill="${TEXT}">IF THE CHALLENGER WINS</text>

<line x1="${CX + 92}" y1="${NY}" x2="${HX - 92}" y2="${NY}" stroke="${LINE}" stroke-width="3"/>
<line x1="${HX + 92}" y1="${NY}" x2="${OX - 92}" y2="${NY}" stroke="${LINE}" stroke-width="3"/>
<g class="${pulse}">
  <line x1="${CX + 92}" y1="${NY}" x2="${HX - 92}" y2="${NY}" stroke="${MINT}" stroke-width="3" stroke-dasharray="6 8"/>
  <line x1="${HX + 92}" y1="${NY}" x2="${OX - 92}" y2="${NY}" stroke="${MINT}" stroke-width="3" stroke-dasharray="6 8"/>
</g>
<text x="${(CX + HX) / 2}" y="${NY + 22}" text-anchor="middle" font-size="11.5" fill="${MUTED}">Fiber channel</text>
<text x="${(HX + OX) / 2}" y="${NY + 22}" text-anchor="middle" font-size="11.5" fill="${MUTED}">Fiber channel</text>

<g transform="translate(${RX},${RY})">
  <rect x="-118" y="-26" width="236" height="52" rx="26" fill="${CARD}" stroke="${LINE}"/>
  <text x="-34" y="5" text-anchor="middle" font-size="15" font-weight="700" fill="${TEXT}">Referee</text>
  <text x="38" y="5" text-anchor="middle" font-size="12" fill="${MUTED}">BeatMe server</text>
</g>
<g class="${playing}">
  <g class="pieces" font-size="22" fill="${TEXT}"><text x="${RX + 134}" y="${RY + 8}">♙</text><text x="${RX + 158}" y="${RY + 8}">♞</text><text x="${RX + 182}" y="${RY + 8}">♛</text></g>
  <text x="${RX + 214}" y="${RY + 4}" font-size="12" fill="${MUTED}">playing…</text>
</g>
<g class="${invoice}">
  <path d="M ${RX + 100} ${RY + 20} Q ${OX - 20} ${RY + 10} ${OX} ${CY - 34}" fill="none" stroke="${MINT}" stroke-width="2" stroke-dasharray="5 6"/>
  <text x="${RX - 170}" y="${RY + 52}" font-size="12" fill="${MINT}">hold invoice · payment hash = sha256(secret)</text>
</g>
${node(CX, "Challenger", "posts the bounty")}
${node(HX, "Hub", "routes it for free")}
${node(OX, "Opponent", "plays for free")}

<g class="${lock}" transform="translate(${OX},${CY})">
  <circle r="31" fill="none" stroke="${MINT}" stroke-width="2.5" stroke-dasharray="5 5"/>
  <text x="40" y="-16" font-size="12.5" font-weight="700" fill="${MINT}">held</text>
</g>
<g class="${coinShow}"><g class="${coin}">
  <circle r="22" fill="${MINT}"/>
  <text y="2" text-anchor="middle" font-size="14" font-weight="800" fill="${INK}">10</text>
  <text y="13" text-anchor="middle" font-size="7.5" font-weight="700" fill="${INK}">CKB</text>
</g></g>
<g class="${keyShow}"><g class="${key}">
  <rect x="-34" y="-12" width="68" height="24" rx="12" fill="${TEXT}"/>
  <text y="4.5" text-anchor="middle" font-size="12" font-weight="800" fill="${INK}">secret</text>
</g></g>
<g class="${crossShow}"><g class="${cross}">
  <rect x="-34" y="-12" width="68" height="24" rx="12" fill="#ff6b6b"/>
  <text y="4.5" text-anchor="middle" font-size="12" font-weight="800" fill="${INK}">cancel</text>
</g></g>
<g class="${paid}" transform="translate(${OX},${CY})">
  <rect x="30" y="-14" width="66" height="28" rx="14" fill="${MINT}"/>
  <text x="63" y="5" text-anchor="middle" font-size="13" font-weight="800" fill="${INK}">PAID</text>
</g>
<g class="${kept}" transform="translate(${CX},${CY})">
  <rect x="30" y="-14" width="88" height="28" rx="14" fill="${TEXT}"/>
  <text x="74" y="5" text-anchor="middle" font-size="13" font-weight="800" fill="${INK}">KEPT IT</text>
</g>

<line x1="32" x2="848" y1="262" y2="262" stroke="${LINE}"/>
${captionSvg}
</svg>
`;
writeFileSync(new URL("../../docs/media/escrow.svg", import.meta.url), svg);
console.log(`escrow.svg, ${svg.length} bytes`);
