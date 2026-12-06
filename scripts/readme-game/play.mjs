/**
 * "Beat me, right here": a chess game against BeatMe, played inside the README through GitHub
 * issues. A visitor clicks a move in the README, which opens an issue titled
 * "BeatMe move: e2e4". The README chess workflow runs this script, which:
 *   1. checks the move with chess.js (visitors play White);
 *   2. lets BeatMe answer as Black (the same two-move lookahead as the landing page's 3D board);
 *   3. redraws the board (docs/readme-game/board.svg) and the README's game section;
 *   4. writes the reply for the issue to $COMMENT_FILE (default comment.md).
 * A visitor who checkmates BeatMe joins the hall of fame.
 *
 *   ISSUE_TITLE="BeatMe move: e2e4" ISSUE_AUTHOR=octocat node scripts/readme-game/play.mjs
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";

import { Chess } from "chess.js";

const ROOT = new URL("../../", import.meta.url);
const STATE = new URL("docs/readme-game/state.json", ROOT);
const BOARD = new URL("docs/readme-game/board.svg", ROOT);
const README = new URL("README.md", ROOT);
const PIECES = new URL("apps/web/public/pieces/", ROOT);
const REPO = process.env.GITHUB_REPOSITORY ?? "daodudestiny56-netizen/beatme";
const START = "<!-- BEATME-GAME:START -->";
const END = "<!-- BEATME-GAME:END -->";

const title = (process.env.ISSUE_TITLE ?? "").trim();
const author = (process.env.ISSUE_AUTHOR ?? "someone").replace(/[^A-Za-z0-9-]/g, "").slice(0, 39);

// ---------------------------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------------------------

const fresh = (game = 1) => ({ game, fen: new Chess().fen(), moves: [], lastMove: null });
const state = existsSync(STATE)
  ? JSON.parse(readFileSync(STATE, "utf8"))
  : { ...fresh(), record: { beatme: 0, visitors: 0, draws: 0 }, winners: [], players: 0, seen: [] };

let reply;
const chess = new Chess(state.fen);
const over = () => chess.isGameOver() || state.moves.length >= 200;

// ---------------------------------------------------------------------------------------------
// BeatMe's move: material and checks two plies deep, with a little variety
// ---------------------------------------------------------------------------------------------

const VALUE = { p: 1, n: 3, b: 3.2, r: 5, q: 9, k: 0 };
function chooseMove(position) {
  let best = null;
  let bestScore = -Infinity;
  for (const move of position.moves({ verbose: true })) {
    let score = move.captured ? VALUE[move.captured] : 0;
    if (move.promotion) score += 8;
    position.move(move);
    if (position.isCheckmate()) score += 1000;
    else if (position.isDraw()) score -= 2;
    else {
      if (position.inCheck()) score += 0.4;
      let worst = 0;
      for (const answer of position.moves({ verbose: true })) {
        if (answer.captured) worst = Math.max(worst, VALUE[answer.captured]);
      }
      score -= worst * 0.9;
      const file = "abcdefgh".indexOf(move.to[0]);
      const rank = Number(move.to[1]) - 1;
      score += (3.5 - Math.abs(3.5 - file)) * 0.04 + (3.5 - Math.abs(3.5 - rank)) * 0.04;
    }
    position.undo();
    score += Math.random() * 0.6;
    if (score > bestScore) {
      bestScore = score;
      best = move;
    }
  }
  return best;
}

// ---------------------------------------------------------------------------------------------
// Apply the visitor's request
// ---------------------------------------------------------------------------------------------

function finishIfOver(lastBy) {
  if (!over()) return null;
  if (chess.isCheckmate()) {
    if (lastBy === "BeatMe") {
      state.record.beatme++;
      return "Checkmate: **BeatMe wins this one.** Start a new game and take your revenge.";
    }
    state.record.visitors++;
    state.winners.unshift({
      user: author,
      game: state.game,
      moves: state.moves.length,
      at: new Date().toISOString().slice(0, 10),
    });
    state.winners = state.winners.slice(0, 20);
    return `**Checkmate. You beat BeatMe!** @${author} joins the hall of fame.`;
  }
  state.record.draws++;
  return "The game is drawn.";
}

const move = /^BeatMe move:\s*([a-h][1-8])([a-h][1-8])([qrbn])?$/i.exec(title);
if (/^BeatMe: new game$/i.test(title)) {
  if (!over() && state.moves.length > 0) {
    reply = `This game is still on (${state.moves.length} moves in). Pick a move in the README to keep playing.`;
  } else {
    Object.assign(state, fresh(state.game + (state.moves.length > 0 ? 1 : 0)));
    chess.load(state.fen);
    reply = "A new game has started. You play White: pick your first move in the README.";
  }
} else if (!move) {
  reply = "That doesn't look like a move. Pick one of the move links in the README.";
} else if (over()) {
  reply = "This game is over. Use **Start a new game** in the README.";
} else {
  const [, from, to, promotion] = move;
  const legal = chess.moves({ verbose: true }).find((m) => m.from === from && m.to === to);
  if (!legal) {
    reply = `\`${from}${to}\` is not a legal move in the current position (someone may have moved first). Have a look at the README and pick again.`;
  } else {
    const played = chess.move({
      from,
      to,
      promotion: legal.promotion ? (promotion ?? "q").toLowerCase() : undefined,
    });
    state.moves.push({ by: author, san: played.san });
    state.lastMove = { from, to };
    if (!state.seen.includes(author)) {
      state.seen.push(author);
      state.players++;
    }
    const end = finishIfOver(author);
    if (end) {
      reply = `You played **${played.san}**. ${end}`;
    } else {
      const answer = chooseMove(chess);
      const made = chess.move(answer);
      state.moves.push({ by: "BeatMe", san: made.san });
      state.lastMove = { from: made.from, to: made.to };
      const afterReply = finishIfOver("BeatMe");
      reply = `You played **${played.san}**, BeatMe answered **${made.san}**.${chess.inCheck() && !afterReply ? " You're in check." : ""} ${afterReply ?? "Your move: pick the next one in the README."}`;
    }
    state.fen = chess.fen();
  }
}

// ---------------------------------------------------------------------------------------------
// Draw the board: the in-app chess board, as an SVG GitHub can show
// ---------------------------------------------------------------------------------------------

const LIGHT = "#eeeed2";
const DARK = "#769656";
const pieceSvg = {};
for (const color of ["w", "b"]) {
  for (const type of ["K", "Q", "R", "B", "N", "P"]) {
    const raw = readFileSync(new URL(`${color}${type}.svg`, PIECES), "utf8");
    pieceSvg[`${color}${type}`] = raw.slice(
      raw.indexOf(">", raw.indexOf("<svg")) + 1,
      raw.lastIndexOf("</svg>"),
    );
  }
}

function boardSvg() {
  const S = 60;
  const cells = [];
  const board = chess.board(); // rank 8 first
  const king = chess.inCheck() ? chess.turn() : null;
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const square = `${"abcdefgh"[f]}${8 - r}`;
      const dark = (f + r) % 2 === 1;
      const x = f * S;
      const y = r * S;
      cells.push(
        `<rect x="${x}" y="${y}" width="${S}" height="${S}" fill="${dark ? DARK : LIGHT}"/>`,
      );
      if (state.lastMove && (state.lastMove.from === square || state.lastMove.to === square)) {
        cells.push(
          `<rect x="${x}" y="${y}" width="${S}" height="${S}" fill="#ffff33" opacity="0.5"/>`,
        );
      }
      const piece = board[r][f];
      if (piece && king && piece.type === "k" && piece.color === king) {
        cells.push(
          `<circle cx="${x + S / 2}" cy="${y + S / 2}" r="${S * 0.48}" fill="url(#check)"/>`,
        );
      }
      if (f === 0)
        cells.push(
          `<text x="${x + 3}" y="${y + 13}" font-size="12" font-weight="700" fill="${dark ? LIGHT : DARK}">${8 - r}</text>`,
        );
      if (r === 7)
        cells.push(
          `<text x="${x + S - 10}" y="${y + S - 4}" font-size="12" font-weight="700" fill="${dark ? LIGHT : DARK}">${"abcdefgh"[f]}</text>`,
        );
      if (piece) {
        cells.push(
          `<svg x="${x}" y="${y}" width="${S}" height="${S}" viewBox="0 0 45 45">${pieceSvg[`${piece.color}${piece.type.toUpperCase()}`]}</svg>`,
        );
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" width="480" height="480" font-family="Segoe UI, Helvetica, Arial, sans-serif">
<defs><radialGradient id="check"><stop offset="0" stop-color="#ff0000"/><stop offset="0.3" stop-color="#e70000"/><stop offset="1" stop-color="#a90000" stop-opacity="0"/></radialGradient></defs>
${cells.join("\n")}
</svg>
`;
}

// ---------------------------------------------------------------------------------------------
// The README section
// ---------------------------------------------------------------------------------------------

const BODY =
  "Just press **Submit new issue**. BeatMe replies here and on the README in about a minute.";
const issueUrl = (issueTitle) =>
  `https://github.com/${REPO}/issues/new?title=${encodeURIComponent(issueTitle)}&body=${encodeURIComponent(BODY)}`;
const link = (issueTitle, text) => `[${text}](${issueUrl(issueTitle)})`;

function section() {
  const lines = [START, ""];
  const lastBeatMe = [...state.moves].reverse().find((m) => m.by === "BeatMe");
  const status = over()
    ? chess.isCheckmate()
      ? chess.turn() === "w"
        ? "**Checkmate: BeatMe won this game.**"
        : `**Checkmate: @${state.moves.at(-1)?.by} beat BeatMe!**`
      : "**The game is drawn.**"
    : state.moves.length === 0
      ? "**A new game is waiting.** You play White against BeatMe. Pick a move below."
      : `**Your move (White).** BeatMe just played **${lastBeatMe?.san}**${chess.inCheck() ? ", and you're in check" : ""}.`;
  lines.push(
    `<p align="center"><img src="docs/readme-game/board.svg?game=${state.game}&move=${state.moves.length}" width="400" alt="The current position of the README chess game"/></p>`,
    "",
  );
  lines.push(
    `<p align="center">${status.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")}<br/><sub>Game ${state.game} · ${state.moves.length} moves · ${state.players} ${state.players === 1 ? "player" : "players"} so far · BeatMe ${state.record.beatme}, visitors ${state.record.visitors}, draws ${state.record.draws}</sub></p>`,
    "",
  );
  if (over()) {
    lines.push(
      `<p align="center"><strong><a href="${issueUrl("BeatMe: new game")}">Start a new game</a></strong></p>`,
      "",
    );
  } else {
    // Every legal move, grouped by piece, as links.
    const names = { k: "King", q: "Queen", r: "Rook", b: "Bishop", n: "Knight", p: "Pawn" };
    const groups = {};
    for (const m of chess.moves({ verbose: true })) {
      if (m.promotion && m.promotion !== "q") continue;
      (groups[m.piece] ??= []).push(link(`BeatMe move: ${m.from}${m.to}`, `\`${m.san}\``));
    }
    lines.push("| Piece | Your legal moves (click one) |", "| --- | --- |");
    for (const piece of ["p", "n", "b", "r", "q", "k"]) {
      if (groups[piece]) lines.push(`| ${names[piece]} | ${groups[piece].join(" ")} |`);
    }
    lines.push("");
  }
  const recent = state.moves.slice(-6);
  if (recent.length > 0) {
    lines.push(
      `<sub>Last moves: ${recent.map((m) => `${m.san} (${m.by === "BeatMe" ? "BeatMe" : `@${m.by}`})`).join(" · ")}</sub>`,
      "",
    );
  }
  if (state.winners.length > 0) {
    lines.push(
      "**Hall of fame, people who beat BeatMe:** " +
        state.winners
          .slice(0, 10)
          .map((w) => `@${w.user} (game ${w.game})`)
          .join(" · "),
      "",
    );
  }
  lines.push(END);
  return lines.join("\n");
}

// ---------------------------------------------------------------------------------------------
// Write everything
// ---------------------------------------------------------------------------------------------

mkdirSync(new URL("docs/readme-game/", ROOT), { recursive: true });
writeFileSync(STATE, `${JSON.stringify(state, null, 2)}\n`);
writeFileSync(BOARD, boardSvg());
const readme = readFileSync(README, "utf8");
const a = readme.indexOf(START);
const b = readme.indexOf(END);
if (a === -1 || b === -1) throw new Error("README has no game markers");
writeFileSync(README, readme.slice(0, a) + section() + readme.slice(b + END.length));
writeFileSync(
  process.env.COMMENT_FILE ?? new URL("comment.md", ROOT),
  `${reply ?? "Done."}\n\n[See the board in the README](https://github.com/${REPO}#beat-me-right-here)\n`,
);
console.log(reply);
