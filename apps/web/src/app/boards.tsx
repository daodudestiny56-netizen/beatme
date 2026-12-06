/**
 * The ten game boards. Each renders the player's view and sends moves; the server is the
 * referee. Move hints come from the same game modules the server uses, so they always agree.
 * Seat 0 is mint, seat 1 is gold.
 */
import {
  BATTLESHIP_SIZE,
  FLEET,
  ayo,
  checkers,
  chess,
  connectFour,
  ludo,
  randomPlacement,
  reversi,
  ultimateTicTacToe,
  type AyoState,
  type BattleshipView,
  type CheckersMove,
  type CheckersState,
  type ChessMove,
  type ChessView,
  type ConnectFourState,
  type DotsState,
  type LudoState,
  type ReversiState,
  type RpsView,
  type ShipPlacement,
  type UltimateState,
} from "@beatme/games";
import { seedRng } from "@beatme/engine";
import type { Seat } from "@beatme/shared";
import { useMemo, useState, type ReactNode } from "react";

import { Button } from "../ui/Button.js";

export interface BoardProps {
  view: unknown;
  seat: Seat | null;
  myTurn: boolean;
  active: boolean;
  onMove: (move: unknown) => void;
}

const SEAT_FILL = ["bg-mint", "bg-gold"] as const;
const SEAT_TEXT = ["text-mint", "text-gold"] as const;
const other = (seat: Seat): Seat => (seat === 0 ? 1 : 0);

// ---------------------------------------------------------------------------------------------
// Chess
// ---------------------------------------------------------------------------------------------

const GLYPH: Record<string, string> = { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };
const FILES = "abcdefgh";

function parseFen(fen: string): (string | null)[] {
  const squares: (string | null)[] = [];
  for (const row of fen.split(" ")[0]!.split("/")) {
    for (const ch of row) {
      if (/\d/.test(ch)) squares.push(...Array<null>(Number(ch)).fill(null));
      else squares.push(ch);
    }
  }
  return squares; // a8..h8, a7..h7, ... a1..h1
}

export function ChessBoard({ view, seat, myTurn, active, onMove }: BoardProps) {
  const v = view as ChessView;
  const [selected, setSelected] = useState<string | null>(null);
  const [promotion, setPromotion] = useState<{ from: string; to: string } | null>(null);
  const legal = useMemo(
    () =>
      seat !== null && myTurn && active
        ? chess.legalMoves({ fen: v.fen, san: v.san, lastMove: v.lastMove, seen: {} }, seat)
        : [],
    [v.fen, v.san, v.lastMove, seat, myTurn, active],
  );
  const squares = parseFen(v.fen);
  const flip = seat === 1;
  const order = Array.from({ length: 64 }, (_, i) => (flip ? 63 - i : i));
  const targets = new Set(legal.filter((m) => m.from === selected).map((m) => m.to));

  const click = (square: string, piece: string | null) => {
    if (selected && targets.has(square)) {
      const options = legal.filter((m) => m.from === selected && m.to === square);
      if (options.some((m) => m.promotion)) setPromotion({ from: selected, to: square });
      else onMove({ from: selected, to: square } satisfies ChessMove);
      setSelected(null);
      return;
    }
    const mine =
      piece && (seat === 0 ? piece === piece.toUpperCase() : piece === piece.toLowerCase());
    setSelected(mine && legal.some((m) => m.from === square) ? square : null);
  };

  return (
    <div className="relative">
      <div className="grid grid-cols-8 overflow-hidden rounded-lg border border-white/10">
        {order.map((index) => {
          const file = index % 8;
          const rank = 8 - Math.floor(index / 8);
          const square = `${FILES[file]}${rank}`;
          const piece = squares[index] ?? null;
          const dark = (file + rank) % 2 === 0;
          const last = v.lastMove && (v.lastMove.from === square || v.lastMove.to === square);
          return (
            <button
              key={square}
              onClick={() => click(square, piece)}
              className={`relative flex aspect-square items-center justify-center text-[min(9vw,2.6rem)] leading-none ${dark ? "bg-[#a8774f]" : "bg-[#e9d3ae]"} ${selected === square ? "ring-4 ring-mint ring-inset" : ""}`}
              aria-label={`${square}${piece ? ` ${piece}` : ""}${targets.has(square) ? ", move here" : ""}`}
            >
              {last && <span className="absolute inset-0 bg-gold/35" />}
              {piece && (
                <span
                  className={`relative ${piece === piece.toUpperCase() ? "text-[#fbfaf6] [text-shadow:0_0_2px_#000,0_1px_2px_#000]" : "text-[#1b1714] [text-shadow:0_0_1px_#fff8]"}`}
                >
                  {GLYPH[piece.toLowerCase()]}
                </span>
              )}
              {targets.has(square) && (
                <span
                  className={`absolute rounded-full ${piece ? "inset-1 border-4 border-mint/80" : "size-1/4 bg-mint/80"}`}
                />
              )}
            </button>
          );
        })}
      </div>
      {promotion && (
        <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/70">
          <div className="surface flex gap-2 p-3">
            {(["q", "r", "b", "n"] as const).map((p) => (
              <button
                key={p}
                className="flex size-14 items-center justify-center rounded-md bg-ink-800 text-4xl text-ink-50 hover:bg-ink-700"
                onClick={() => {
                  onMove({ ...promotion, promotion: p } satisfies ChessMove);
                  setPromotion(null);
                }}
              >
                {GLYPH[p]}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Draughts (checkers)
// ---------------------------------------------------------------------------------------------

export function DraughtsBoard({ view, seat, myTurn, active, onMove }: BoardProps) {
  const v = view as Omit<CheckersState, "seen">;
  const [selected, setSelected] = useState<number | null>(null);
  const legal = useMemo(
    () => (seat !== null && myTurn && active ? checkers.legalMoves({ ...v, seen: {} }, seat) : []),
    [v, seat, myTurn, active],
  );
  const flip = seat === 1;
  const paths = legal.filter((m) => m.path[0] === selected);
  const destinations = new Map(paths.map((m) => [m.path.at(-1)!, m] as const));

  return (
    <div className="grid grid-cols-8 overflow-hidden rounded-lg border border-white/10">
      {Array.from({ length: 64 }, (_, i) => (flip ? 63 - i : i)).map((square) => {
        const dark = (Math.floor(square / 8) + (square % 8)) % 2 === 1;
        const piece = v.board[square];
        const last = v.lastMove?.path.includes(square);
        return (
          <button
            key={square}
            disabled={!dark}
            onClick={() => {
              const move = destinations.get(square);
              if (move) {
                onMove(move satisfies CheckersMove);
                setSelected(null);
              } else setSelected(legal.some((m) => m.path[0] === square) ? square : null);
            }}
            className={`relative flex aspect-square items-center justify-center ${dark ? "bg-[#7a5232]" : "bg-[#e9d3ae]"} ${selected === square ? "ring-4 ring-mint ring-inset" : ""}`}
            aria-label={`square ${square}${destinations.has(square) ? ", move here" : ""}`}
          >
            {last && <span className="absolute inset-0 bg-gold/25" />}
            {piece && (
              <span
                className={`relative flex size-[72%] items-center justify-center rounded-full border-2 shadow-[0_3px_0_rgb(0_0_0/0.35)] ${piece.seat === 0 ? "border-mint-deep bg-mint" : "border-[#b9822a] bg-gold"}`}
              >
                {piece.king && <span className="text-sm font-black text-ink-950">♛</span>}
              </span>
            )}
            {destinations.has(square) && (
              <span className="absolute size-1/4 rounded-full bg-mint/80" />
            )}
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Ayo
// ---------------------------------------------------------------------------------------------

function Seeds({ count }: { count: number }) {
  return (
    <span className="flex max-w-[3.4rem] flex-wrap justify-center gap-[3px]">
      {Array.from({ length: Math.min(count, 12) }, (_, i) => (
        <span
          key={i}
          className="size-2 rounded-full bg-[#d9c7a7] shadow-[inset_-1px_-1px_0_rgb(0_0_0/0.3)]"
        />
      ))}
    </span>
  );
}

export function AyoBoard({ view, seat, myTurn, active, onMove }: BoardProps) {
  const v = view as AyoState;
  const me: Seat = seat ?? 0;
  const legal = new Set(seat !== null && myTurn && active ? ayo.legalMoves(v, seat) : []);
  const pit = (absolute: number, mine: boolean, index: number) => (
    <button
      key={absolute}
      disabled={!mine || !legal.has(index)}
      onClick={() => onMove(index)}
      className={`relative flex aspect-square flex-col items-center justify-center gap-1 rounded-full bg-[#5a3a22] shadow-[inset_0_6px_14px_rgb(0_0_0/0.55)] transition ${mine && legal.has(index) ? "ring-2 ring-mint hover:bg-[#6b4629]" : ""} ${v.lastMove?.capturedPits.includes(absolute) ? "ring-2 ring-gold" : ""}`}
      aria-label={`pit with ${v.pits[absolute]} seeds`}
    >
      <Seeds count={v.pits[absolute] ?? 0} />
      <span className="absolute -bottom-0.5 text-[11px] font-semibold text-[#f3e4c8]">
        {v.pits[absolute]}
      </span>
    </button>
  );
  const them = other(me);
  return (
    <div className="rounded-2xl bg-[#8a5a33] p-3 shadow-[inset_0_2px_0_rgb(255_255_255/0.15),0_20px_40px_-20px_rgb(0_0_0/0.8)]">
      <div className="mb-2 flex justify-between px-1 text-xs font-semibold text-[#f3e4c8]">
        <span>Opponent captured: {v.captured[them]}</span>
      </div>
      <div className="grid grid-cols-6 gap-2">
        {Array.from({ length: 6 }, (_, j) => pit(them * 6 + (5 - j), false, 5 - j))}
      </div>
      <div className="my-2 h-px bg-black/25" />
      <div className="grid grid-cols-6 gap-2">
        {Array.from({ length: 6 }, (_, i) => pit(me * 6 + i, seat !== null, i))}
      </div>
      <div className="mt-2 flex justify-between px-1 text-xs font-semibold text-[#f3e4c8]">
        <span>You captured: {v.captured[me]}</span>
        {v.lastMove?.grandSlam && <span>Grand slam: no capture</span>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Connect Four
// ---------------------------------------------------------------------------------------------

export function ConnectFourBoard({ view, seat, myTurn, active, onMove }: BoardProps) {
  const v = view as ConnectFourState;
  const legal = new Set(seat !== null && myTurn && active ? connectFour.legalMoves(v, seat) : []);
  const win = new Set(v.winLine ?? []);
  return (
    <div className="grid grid-cols-7 gap-1.5 rounded-2xl bg-[#1b3a8a] p-2.5">
      {Array.from({ length: 7 }, (_, col) => (
        <button
          key={col}
          disabled={!legal.has(col)}
          onClick={() => onMove(col)}
          className="group flex flex-col gap-1.5 rounded-lg disabled:cursor-default"
          aria-label={`column ${col + 1}`}
        >
          {Array.from({ length: 6 }, (_, row) => {
            const cell = v.board[row * 7 + col];
            return (
              <span
                key={row}
                className={`aspect-square rounded-full ${cell === null || cell === undefined ? "bg-ink-950 group-enabled:group-hover:bg-ink-800" : SEAT_FILL[cell]} ${win.has(row * 7 + col) ? "ring-4 ring-white" : ""}`}
              />
            );
          })}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Ultimate Tic-Tac-Toe
// ---------------------------------------------------------------------------------------------

const MARK = ["×", "○"] as const;

export function UltimateBoard({ view, seat, myTurn, active, onMove }: BoardProps) {
  const v = view as UltimateState;
  const legal = seat !== null && myTurn && active ? ultimateTicTacToe.legalMoves(v, seat) : [];
  const playable = new Set(legal.map((m) => m.board * 9 + m.cell));
  return (
    <div className="grid grid-cols-3 gap-2 rounded-xl bg-ink-800 p-2">
      {Array.from({ length: 9 }, (_, board) => {
        const status = v.boards[board];
        return (
          <div
            key={board}
            className={`relative grid grid-cols-3 gap-0.5 rounded-md p-1 ${legal.some((m) => m.board === board) ? "bg-mint/10 ring-1 ring-mint/50" : "bg-ink-900"}`}
          >
            {Array.from({ length: 9 }, (_, cell) => {
              const owner = v.cells[board * 9 + cell];
              const index = board * 9 + cell;
              return (
                <button
                  key={cell}
                  disabled={!playable.has(index)}
                  onClick={() => onMove({ board, cell })}
                  className="flex aspect-square items-center justify-center rounded-sm bg-ink-850 text-lg font-bold enabled:hover:bg-ink-700"
                >
                  {owner !== null && owner !== undefined && (
                    <span className={SEAT_TEXT[owner]}>{MARK[owner]}</span>
                  )}
                </button>
              );
            })}
            {status !== null && status !== undefined && (
              <span className="absolute inset-0 flex items-center justify-center rounded-md bg-ink-950/80 text-5xl font-bold">
                {status === "draw" ? (
                  <span className="text-ink-500">–</span>
                ) : (
                  <span className={SEAT_TEXT[status]}>{MARK[status]}</span>
                )}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Dots and Boxes
// ---------------------------------------------------------------------------------------------

export function DotsBoard({ view, seat, myTurn, active, onMove }: BoardProps) {
  const v = view as DotsState;
  const canMove = seat !== null && myTurn && active;
  const S = 60;
  const P = 14;
  const lineAt = (line: number) => {
    if (line < 20) {
      const r = Math.floor(line / 4);
      const c = line % 4;
      return { x1: P + c * S, y1: P + r * S, x2: P + (c + 1) * S, y2: P + r * S };
    }
    const i = line - 20;
    const r = Math.floor(i / 5);
    const c = i % 5;
    return { x1: P + c * S, y1: P + r * S, x2: P + c * S, y2: P + (r + 1) * S };
  };
  const colours = ["#18efb1", "#f2b544"];
  return (
    <svg viewBox={`0 0 ${S * 4 + P * 2} ${S * 4 + P * 2}`} className="w-full rounded-xl bg-ink-900">
      {v.boxes.map((owner, box) =>
        owner === null ? null : (
          <rect
            key={box}
            x={P + (box % 4) * S + 4}
            y={P + Math.floor(box / 4) * S + 4}
            width={S - 8}
            height={S - 8}
            rx="6"
            fill={colours[owner]}
            opacity="0.22"
          />
        ),
      )}
      {v.lines.map((owner, line) => {
        const l = lineAt(line);
        return (
          <g key={line}>
            <line
              {...l}
              stroke={owner === null ? "#2e2e33" : colours[owner]}
              strokeWidth={owner === null ? 3 : 6}
              strokeLinecap="round"
            />
            {owner === null && canMove && (
              <line
                {...l}
                stroke="transparent"
                strokeWidth="22"
                className="cursor-pointer hover:stroke-white/20"
                onClick={() => onMove(line)}
              />
            )}
          </g>
        );
      })}
      {Array.from({ length: 25 }, (_, d) => (
        <circle key={d} cx={P + (d % 5) * S} cy={P + Math.floor(d / 5) * S} r="5" fill="#ececee" />
      ))}
    </svg>
  );
}

// ---------------------------------------------------------------------------------------------
// Reversi
// ---------------------------------------------------------------------------------------------

export function ReversiBoard({ view, seat, myTurn, active, onMove }: BoardProps) {
  const v = view as ReversiState;
  const legal = new Set(seat !== null && myTurn && active ? reversi.legalMoves(v, seat) : []);
  return (
    <div className="grid grid-cols-8 gap-0.5 rounded-xl bg-[#0d3b2a] p-1.5">
      {v.board.map((disc, square) => (
        <button
          key={square}
          disabled={!legal.has(square)}
          onClick={() => onMove(square)}
          className="relative flex aspect-square items-center justify-center rounded-sm bg-[#14573e] enabled:hover:bg-[#1a6a4c]"
        >
          {disc !== null && (
            <span
              className={`size-[78%] rounded-full shadow-[0_2px_0_rgb(0_0_0/0.4)] ${disc === 0 ? "bg-ink-950" : "bg-ink-50"}`}
            />
          )}
          {legal.has(square) && <span className="size-1/4 rounded-full bg-mint/70" />}
          {v.lastMove?.square === square && (
            <span className="absolute inset-0 rounded-sm ring-2 ring-gold ring-inset" />
          )}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Rock-Paper-Scissors
// ---------------------------------------------------------------------------------------------

const RPS_ICON = { rock: "✊", paper: "✋", scissors: "✌️" } as const;

export function RpsBoard({ view, seat, active, onMove }: BoardProps) {
  const v = view as RpsView;
  const me = seat ?? 0;
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-center gap-6 font-display text-6xl font-medium">
        <span className="text-mint">{v.score[me]}</span>
        <span className="text-ink-500">:</span>
        <span className="text-gold">{v.score[other(me)]}</span>
      </div>
      <p className="text-center text-sm text-ink-400">
        {v.yourChoice ? `You chose ${v.yourChoice}. ` : "Choose your move. "}
        {v.chosen[other(me)] ? "Your opponent has chosen." : "Waiting for your opponent."}
      </p>
      <div className="grid grid-cols-3 gap-3">
        {(["rock", "paper", "scissors"] as const).map((choice) => (
          <button
            key={choice}
            disabled={!active || seat === null || v.yourChoice !== null}
            onClick={() => onMove(choice)}
            className={`flex aspect-square flex-col items-center justify-center gap-2 rounded-2xl border text-5xl transition enabled:hover:border-mint ${v.yourChoice === choice ? "border-mint bg-mint/10" : "border-white/10 bg-ink-850"} disabled:opacity-60`}
          >
            {RPS_ICON[choice]}
            <span className="text-xs font-semibold text-ink-300 capitalize">{choice}</span>
          </button>
        ))}
      </div>
      {v.rounds.length > 0 && (
        <ol className="space-y-1 text-sm text-ink-400">
          {v.rounds.map((round, i) => (
            <li key={i} className="flex justify-between">
              <span>Round {i + 1}</span>
              <span>
                {RPS_ICON[round.choices[me]]} vs {RPS_ICON[round.choices[other(me)]]} ·{" "}
                {round.winner === null ? (
                  "tie"
                ) : round.winner === me ? (
                  <span className="text-mint">you won</span>
                ) : (
                  <span className="text-gold">they won</span>
                )}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Battleship
// ---------------------------------------------------------------------------------------------

function placementCells(ships: ShipPlacement[]): number[][] {
  return ships.map((ship, i) =>
    Array.from({ length: FLEET[i]!.length }, (_, k) =>
      ship.horizontal
        ? ship.row * BATTLESHIP_SIZE + ship.col + k
        : (ship.row + k) * BATTLESHIP_SIZE + ship.col,
    ),
  );
}

function Grid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-10 gap-0.5 rounded-lg bg-[#0b2235] p-1">{children}</div>;
}

export function BattleshipBoard({ view, seat, myTurn, active, onMove }: BoardProps) {
  const v = view as BattleshipView;
  const me = seat ?? 0;
  const [plan, setPlan] = useState(() => randomPlacement(seedRng(String(Math.random())))[0]);

  if (v.phase === "placing") {
    const mine = new Set(placementCells(plan).flat());
    return (
      <div className="space-y-4">
        <p className="text-sm text-ink-300">
          {v.placed[me]
            ? "Fleet placed. Waiting for your opponent…"
            : "Place your fleet. Shuffle until you like it, then confirm."}
        </p>
        <Grid>
          {Array.from({ length: 100 }, (_, cell) => (
            <span
              key={cell}
              className={`aspect-square rounded-[2px] ${(v.placed[me] ? new Set((v.yourFleet ?? []).flat()) : mine).has(cell) ? "bg-ink-300" : "bg-[#123450]"}`}
            />
          ))}
        </Grid>
        {!v.placed[me] && seat !== null && (
          <div className="flex gap-2">
            <Button
              variant="secondary"
              onClick={() => setPlan(randomPlacement(seedRng(String(Math.random())))[0])}
            >
              Shuffle
            </Button>
            <Button onClick={() => onMove({ type: "place", ships: plan })}>Confirm fleet</Button>
          </div>
        )}
      </div>
    );
  }

  const myShots = new Map(v.shots[me].map((s) => [s.cell, s.hit]));
  const theirShots = new Map(v.shots[other(me)].map((s) => [s.cell, s.hit]));
  const sunkTheirs = new Set(v.sunk[other(me)].flat());
  const myFleet = new Set((v.yourFleet ?? []).flat());
  const canFire = seat !== null && myTurn && active;
  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow mb-2 text-ink-400">
          Enemy waters {canFire && <span className="text-mint">· fire!</span>}
        </p>
        <Grid>
          {Array.from({ length: 100 }, (_, cell) => {
            const shot = myShots.get(cell);
            return (
              <button
                key={cell}
                disabled={!canFire || shot !== undefined}
                onClick={() => onMove({ type: "fire", cell })}
                className={`flex aspect-square items-center justify-center rounded-[2px] text-xs ${sunkTheirs.has(cell) ? "bg-clay" : shot ? "bg-gold" : shot === false ? "bg-[#123450] text-ink-500" : "bg-[#123450] enabled:hover:bg-[#1d4c70]"}`}
              >
                {shot === false && "•"}
              </button>
            );
          })}
        </Grid>
      </div>
      <div>
        <p className="eyebrow mb-2 text-ink-400">Your fleet</p>
        <Grid>
          {Array.from({ length: 100 }, (_, cell) => {
            const shot = theirShots.get(cell);
            return (
              <span
                key={cell}
                className={`flex aspect-square items-center justify-center rounded-[2px] text-xs ${shot ? "bg-clay" : myFleet.has(cell) ? "bg-ink-400" : "bg-[#123450]"} ${shot === false ? "text-ink-500" : ""}`}
              >
                {shot === false && "•"}
              </span>
            );
          })}
        </Grid>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Ludo
// ---------------------------------------------------------------------------------------------

const DICE = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];

export function LudoBoard({ view, seat, myTurn, active, onMove }: BoardProps) {
  const v = view as Omit<LudoState, "rng">;
  const me = seat ?? 0;
  const legal = new Set(
    seat !== null && myTurn && active ? ludo.legalMoves({ ...v, rng: [0, 0, 0, 0] }, seat) : [],
  );
  const row = (who: Seat) => (
    <div className="space-y-2">
      {v.tokens[who].map((progress, token) => {
        const movable = who === me && legal.has(token);
        return (
          <button
            key={token}
            disabled={!movable}
            onClick={() => onMove(token)}
            className={`flex w-full items-center gap-3 rounded-full border px-3 py-2 text-left ${movable ? "border-mint bg-mint/10" : "border-white/10 bg-ink-850"}`}
          >
            <span className={`size-4 shrink-0 rounded-full ${SEAT_FILL[who]}`} />
            <span className="relative h-2 flex-1 overflow-hidden rounded-full bg-ink-700">
              <span
                className={`absolute inset-y-0 left-0 ${SEAT_FILL[who]}`}
                style={{ width: `${(Math.max(progress, 0) / 56) * 100}%` }}
              />
            </span>
            <span className="w-14 text-right text-xs text-ink-300">
              {progress === -1 ? "Yard" : progress === 56 ? "Home" : `${progress}/56`}
            </span>
          </button>
        );
      })}
    </div>
  );
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-center gap-4">
        <span className="text-7xl leading-none text-ink-50">{DICE[v.dice]}</span>
        <p className="text-sm text-ink-300">
          {v.next === me
            ? legal.size
              ? "Your roll: pick a token"
              : "No move with this roll"
            : "Opponent's roll"}
        </p>
      </div>
      <div>
        <p className="eyebrow mb-2 text-mint">Your tokens</p>
        {row(me)}
      </div>
      <div>
        <p className="eyebrow mb-2 text-gold">Opponent</p>
        {row(other(me))}
      </div>
    </div>
  );
}
