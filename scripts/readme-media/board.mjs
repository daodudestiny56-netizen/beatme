/**
 * Draws docs/media/board.svg: a chessboard that plays a game by itself, for the top of the README.
 * The game is Morphy's "Opera Game" (Paris, 1858), checked move by move with chess.js. The board
 * and pieces are the ones in the app. GitHub runs no script in a README, but it does play CSS
 * animations inside an SVG, so every piece is a group with its own keyframes.
 *
 *   node scripts/readme-media/board.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";

import { Chess } from "chess.js";

const ROOT = new URL("../../", import.meta.url);
const PIECES = new URL("apps/web/public/pieces/", ROOT);
const GAME =
  "e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#".split(
    " ",
  );

const S = 60; // square size
const LIGHT = "#eeeed2";
const DARK = "#769656";
const START = 1.2; // seconds before the first move
const PLY = 1.55; // seconds per move
const SLIDE = 0.42; // seconds a piece takes to slide
const HOLD = 5; // seconds the final position stays
const FADE = 0.7;
const TOTAL = START + GAME.length * PLY + HOLD + FADE * 2;
const pct = (t) => `${((t / TOTAL) * 100).toFixed(3)}%`;
const xy = (square) => ["abcdefgh".indexOf(square[0]) * S, (8 - Number(square[1])) * S];

// Piece artwork, without each file's own <svg> wrapper.
const art = {};
for (const color of ["w", "b"])
  for (const type of ["K", "Q", "R", "B", "N", "P"]) {
    const raw = readFileSync(new URL(`${color}${type}.svg`, PIECES), "utf8");
    art[`${color}${type}`] = raw.slice(
      raw.indexOf(">", raw.indexOf("<svg")) + 1,
      raw.lastIndexOf("</svg>"),
    );
  }

// Follow every piece through the game.
const chess = new Chess();
const pieces = []; // { id, art, path: [{ t, square }], capturedAt }
const at = {}; // square -> piece
for (const [r, row] of chess.board().entries())
  for (const [f, cell] of row.entries()) {
    if (!cell) continue;
    const square = `${"abcdefgh"[f]}${8 - r}`;
    const piece = {
      id: `p${pieces.length}`,
      art: `${cell.color}${cell.type.toUpperCase()}`,
      path: [{ t: 0, square }],
      capturedAt: null,
    };
    pieces.push(piece);
    at[square] = piece;
  }
const moves = [];
const checks = [];
for (const [i, san] of GAME.entries()) {
  const move = chess.move(san);
  const t = START + i * PLY;
  const victim = move.isEnPassant() ? at[`${move.to[0]}${move.from[1]}`] : at[move.to];
  if (victim) victim.capturedAt = t + SLIDE * 0.6;
  const mover = at[move.from];
  delete at[move.from];
  at[move.to] = mover;
  mover.path.push({ t, square: move.to });
  if (move.isKingsideCastle() || move.isQueensideCastle()) {
    const rank = move.from[1];
    const [rf, rt] = move.isKingsideCastle() ? [`h${rank}`, `f${rank}`] : [`a${rank}`, `d${rank}`];
    const rook = at[rf];
    delete at[rf];
    at[rt] = rook;
    rook.path.push({ t, square: rt });
  }
  moves.push({ t, from: move.from, to: move.to });
  if (chess.inCheck()) {
    const king = Object.entries(at).find(
      ([, p]) => p.art === (chess.turn() === "w" ? "wK" : "bK"),
    )[0];
    checks.push({ t: t + SLIDE, square: king, mate: chess.isCheckmate() });
  }
}
if (!chess.isCheckmate()) throw new Error("the game should end in checkmate");

// CSS: each piece slides between squares; captured pieces fade; everything resets while hidden.
let css = `.board-anim{animation:fade ${TOTAL}s infinite}@keyframes fade{0%{opacity:0}${pct(FADE)}{opacity:1}${pct(TOTAL - FADE)}{opacity:1}100%{opacity:0}}\n`;
const ease = "cubic-bezier(.45,.05,.25,1)";
const layers = [];
for (const piece of pieces) {
  const frames = [];
  let [x, y] = xy(piece.path[0].square);
  frames.push(`0%{transform:translate(${x}px,${y}px)}`);
  for (const step of piece.path.slice(1)) {
    if (piece.capturedAt !== null && step.t >= piece.capturedAt) break;
    frames.push(
      `${pct(step.t)}{transform:translate(${x}px,${y}px);animation-timing-function:${ease}}`,
    );
    [x, y] = xy(step.square);
    frames.push(`${pct(step.t + SLIDE)}{transform:translate(${x}px,${y}px)}`);
  }
  frames.push(`${pct(TOTAL - 0.01)}{transform:translate(${x}px,${y}px)}`);
  const [x0, y0] = xy(piece.path[0].square);
  frames.push(`100%{transform:translate(${x0}px,${y0}px)}`);
  let anim = `${piece.id} ${TOTAL}s infinite linear`;
  css += `@keyframes ${piece.id}{${frames.join("")}}\n`;
  if (piece.capturedAt !== null) {
    css += `@keyframes ${piece.id}o{0%{opacity:1}${pct(piece.capturedAt)}{opacity:1}${pct(piece.capturedAt + 0.2)}{opacity:0}${pct(TOTAL - 0.01)}{opacity:0}100%{opacity:1}}\n`;
    anim += `,${piece.id}o ${TOTAL}s infinite linear`;
  }
  css += `.${piece.id}{animation:${anim}}\n`;
  layers.push(
    `<g class="${piece.id}"><svg width="${S}" height="${S}" viewBox="0 0 45 45">${art[piece.art]}</svg></g>`,
  );
}

// The last move's two squares, tinted yellow as in the app.
for (const end of ["from", "to"]) {
  const frames = ["0%{opacity:0;transform:translate(0,0)}"];
  for (const [i, m] of moves.entries()) {
    const [x, y] = xy(m[end]);
    const prev = i === 0 ? [0, 0] : xy(moves[i - 1][end]);
    frames.push(
      `${pct(m.t)}{opacity:${i === 0 ? 0 : 1};transform:translate(${prev[0]}px,${prev[1]}px)}`,
    );
    frames.push(`${pct(m.t + 0.01)}{opacity:1;transform:translate(${x}px,${y}px)}`);
  }
  const last = xy(moves.at(-1)[end]);
  frames.push(
    `${pct(TOTAL - 0.01)}{opacity:1;transform:translate(${last[0]}px,${last[1]}px)}`,
    "100%{opacity:0}",
  );
  css += `@keyframes hl${end}{${frames.join("")}}.hl${end}{animation:hl${end} ${TOTAL}s infinite step-end}\n`;
}

// A red glow on the king in check; it stays on at checkmate.
const glows = checks.map((c, i) => {
  const until = c.mate ? TOTAL - FADE : c.t + PLY - SLIDE;
  css += `@keyframes ck${i}{0%{opacity:0}${pct(c.t)}{opacity:0}${pct(c.t + 0.15)}{opacity:1}${pct(until)}{opacity:1}${pct(until + 0.15)}{opacity:0}100%{opacity:0}}.ck${i}{opacity:0;animation:ck${i} ${TOTAL}s infinite linear}\n`;
  const [x, y] = xy(c.square);
  return `<circle class="ck${i}" cx="${x + S / 2}" cy="${y + S / 2}" r="${S * 0.48}" fill="url(#check)"/>`;
});

const squares = [];
for (let r = 0; r < 8; r++)
  for (let f = 0; f < 8; f++) {
    const dark = (f + r) % 2 === 1;
    squares.push(
      `<rect x="${f * S}" y="${r * S}" width="${S}" height="${S}" fill="${dark ? DARK : LIGHT}"/>`,
    );
    if (f === 0)
      squares.push(
        `<text x="3" y="${r * S + 13}" font-size="12" font-weight="700" fill="${dark ? LIGHT : DARK}">${8 - r}</text>`,
      );
    if (r === 7)
      squares.push(
        `<text x="${f * S + S - 10}" y="${8 * S - 4}" font-size="12" font-weight="700" fill="${dark ? LIGHT : DARK}">${"abcdefgh"[f]}</text>`,
      );
  }

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" width="480" height="480" font-family="Segoe UI, Helvetica, Arial, sans-serif">
<title>A chessboard replaying Morphy's Opera Game (Paris, 1858)</title>
<style>
${css}</style>
<defs><radialGradient id="check"><stop offset="0" stop-color="#ff0000"/><stop offset="0.3" stop-color="#e70000"/><stop offset="1" stop-color="#a90000" stop-opacity="0"/></radialGradient></defs>
${squares.join("\n")}
<g class="board-anim">
<rect class="hlfrom" width="${S}" height="${S}" fill="#ffff33" opacity="0.5"/>
<rect class="hlto" width="${S}" height="${S}" fill="#ffff33" opacity="0.5"/>
${glows.join("\n")}
${layers.join("\n")}
</g>
</svg>
`;
writeFileSync(new URL("docs/media/board.svg", ROOT), svg);
console.log(
  `board.svg: ${GAME.length} moves, ${TOTAL.toFixed(1)} s loop, ${(svg.length / 1024).toFixed(0)} KB`,
);
