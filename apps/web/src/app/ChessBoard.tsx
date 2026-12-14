/**
 * The in-game chessboard, in the style players know from chess.com: green and cream squares,
 * coordinates in the corners, a yellow tint on the selected square and the last move, grey dots
 * for legal moves and rings for captures, a red glow on a king in check, drag-and-drop or
 * tap-to-move, sliding moves and a promotion picker over the promotion square.
 *
 * Pieces: Cburnett's set (CC BY-SA 3.0, Wikimedia Commons; see docs/CREDITS.md).
 */
import { chess, type ChessMove, type ChessView } from "@beatme/games";
import { Chess } from "chess.js";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";

import { useMessages } from "../i18n/I18n.js";
import type { BoardProps } from "./boards.js";

const FILES = "abcdefgh";
const LIGHT = "#eeeed2";
const DARK = "#769656";
const PROMOTIONS = ["q", "n", "r", "b"] as const;

/** a8..h8, a7..h7, ... a1..h1: each square's piece in FEN letters (white upper case). */
function parseFen(fen: string): (string | null)[] {
  const squares: (string | null)[] = [];
  for (const row of fen.split(" ")[0]!.split("/")) {
    for (const ch of row) {
      if (/\d/.test(ch)) squares.push(...Array<null>(Number(ch)).fill(null));
      else squares.push(ch);
    }
  }
  return squares;
}

const pieceImage = (letter: string) =>
  `/pieces/${letter === letter.toUpperCase() ? "w" : "b"}${letter.toUpperCase()}.svg`;

const squareName = (index: number) => `${FILES[index % 8]}${8 - Math.floor(index / 8)}`;
const indexOf = (square: string) => (8 - Number(square[1])) * 8 + FILES.indexOf(square[0]!);

interface Drag {
  from: string;
  piece: string;
  x: number;
  y: number;
  over: string | null;
}

export function ChessBoard({ view, seat, myTurn, active, onMove }: BoardProps) {
  const v = view as ChessView;
  const t = useMessages().play.boards.chess;
  const board = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [promotion, setPromotion] = useState<{ from: string; to: string } | null>(null);

  const legal = useMemo(
    () =>
      seat !== null && myTurn && active
        ? chess.legalMoves({ fen: v.fen, san: v.san, lastMove: v.lastMove, seen: {} }, seat)
        : [],
    [v.fen, v.san, v.lastMove, seat, myTurn, active],
  );
  // The king of the side to move, if it is in check.
  const checkedKing = useMemo(() => {
    const position = new Chess(v.fen);
    if (!position.inCheck()) return null;
    const king = position.turn() === "w" ? "K" : "k";
    const index = parseFen(v.fen).indexOf(king);
    return index >= 0 ? squareName(index) : null;
  }, [v.fen]);

  const squares = parseFen(v.fen);
  const flip = seat === 1;
  const from = drag?.from ?? selected;
  const lastFrom = v.lastMove?.from;
  const lastTo = v.lastMove?.to;
  const targets = new Map(
    legal.filter((m) => m.from === from).map((m) => [m.to, m.promotion !== undefined] as const),
  );
  const mine = (piece: string | null) =>
    !!piece && (seat === 0 ? piece === piece.toUpperCase() : piece === piece.toLowerCase());
  const movable = (square: string) => legal.some((m) => m.from === square);

  // Slide the last move's piece in from where it came from.
  useEffect(() => {
    if (!lastFrom || !lastTo) return;
    const element = board.current?.querySelector<HTMLElement>(`[data-piece="${lastTo}"]`);
    if (!element) return;
    const a = indexOf(lastFrom);
    const b = indexOf(lastTo);
    const sign = flip ? -1 : 1;
    const dx = ((a % 8) - (b % 8)) * 100 * sign;
    const dy = (Math.floor(a / 8) - Math.floor(b / 8)) * 100 * sign;
    element.animate([{ transform: `translate(${dx}%, ${dy}%)` }, { transform: "none" }], {
      duration: 140,
      easing: "ease-out",
    });
  }, [lastFrom, lastTo, flip]);

  const play = (to: string) => {
    if (!from) return;
    if (targets.get(to)) setPromotion({ from, to });
    else onMove({ from, to } satisfies ChessMove);
    setSelected(null);
  };

  /** Which square a point on the board falls in. */
  const squareAt = (clientX: number, clientY: number) => {
    const rect = board.current!.getBoundingClientRect();
    const col = Math.floor(((clientX - rect.left) / rect.width) * 8);
    const row = Math.floor(((clientY - rect.top) / rect.height) * 8);
    if (col < 0 || col > 7 || row < 0 || row > 7) return null;
    const display = row * 8 + col;
    return squareName(flip ? 63 - display : display);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (promotion || event.button !== 0) return;
    const square = squareAt(event.clientX, event.clientY);
    if (!square) return;
    if (selected && targets.has(square)) return play(square);
    const piece = squares[indexOf(square)] ?? null;
    if (mine(piece) && movable(square)) {
      event.currentTarget.setPointerCapture(event.pointerId);
      const rect = board.current!.getBoundingClientRect();
      setSelected(square);
      setDrag({
        from: square,
        piece: piece!,
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
        over: square,
      });
    } else {
      setSelected(null);
    }
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    const rect = board.current!.getBoundingClientRect();
    setDrag({
      ...drag,
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
      over: squareAt(event.clientX, event.clientY),
    });
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    const to = squareAt(event.clientX, event.clientY);
    setDrag(null);
    // Dropped on a legal square: move. Dropped back on its own square: it stays selected.
    if (to && to !== drag.from && targets.has(to)) play(to);
  };

  const cell = 100 / 8;
  return (
    <div className="relative select-none">
      <div
        ref={board}
        className="relative grid aspect-square touch-none grid-cols-8 grid-rows-8 overflow-hidden rounded-[3px] shadow-[0_8px_30px_-8px_rgb(0_0_0/0.6)]"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => setDrag(null)}
      >
        {Array.from({ length: 64 }, (_, display) => {
          const index = flip ? 63 - display : display;
          const square = squareName(index);
          const file = index % 8;
          const rank = 8 - Math.floor(index / 8);
          const dark = (file + rank) % 2 === 1;
          const piece = squares[index] ?? null;
          const highlighted =
            square === from ||
            (v.lastMove && (v.lastMove.from === square || v.lastMove.to === square));
          const target = targets.has(square);
          const row = Math.floor(display / 8);
          const col = display % 8;
          return (
            <div
              key={square}
              className="relative"
              style={{ background: dark ? DARK : LIGHT }}
              data-square={square}
              aria-label={t.square(square, piece, target)}
            >
              {highlighted && <span className="absolute inset-0 bg-[rgb(255_255_51/0.5)]" />}
              {square === checkedKing && (
                <span className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#ff0000_0%,#e70000_25%,rgb(169_0_0/0)_89%)]" />
              )}
              {drag?.over === square && square !== drag.from && (
                <span className="absolute inset-0 shadow-[inset_0_0_0_4px_rgb(255_255_255/0.65)]" />
              )}
              {col === 0 && (
                <span
                  className="absolute top-[3%] left-[5%] text-[clamp(9px,2.6vw,13px)] leading-none font-bold"
                  style={{ color: dark ? LIGHT : DARK }}
                >
                  {rank}
                </span>
              )}
              {row === 7 && (
                <span
                  className="absolute right-[6%] bottom-[2%] text-[clamp(9px,2.6vw,13px)] leading-none font-bold"
                  style={{ color: dark ? LIGHT : DARK }}
                >
                  {FILES[file]}
                </span>
              )}
              {piece && (
                <img
                  data-piece={square}
                  src={pieceImage(piece)}
                  alt=""
                  draggable={false}
                  className={`relative size-full ${mine(piece) && movable(square) ? "cursor-grab" : ""} ${drag?.from === square ? "opacity-30" : ""}`}
                />
              )}
              {target &&
                (piece ? (
                  <span className="absolute inset-0 rounded-full border-[min(1.6vw,7px)] border-black/[0.14]" />
                ) : (
                  <span className="absolute top-1/2 left-1/2 size-[33%] -translate-1/2 rounded-full bg-black/[0.14]" />
                ))}
            </div>
          );
        })}

        {drag && (
          <img
            src={pieceImage(drag.piece)}
            alt=""
            className="pointer-events-none absolute z-20 -translate-1/2 cursor-grabbing"
            style={{ left: drag.x, top: drag.y, width: `${cell}%`, height: `${cell}%` }}
          />
        )}
      </div>

      {promotion && (
        <>
          <button
            className="absolute inset-0 z-30 cursor-default bg-black/40"
            aria-label={t.cancelPromotion}
            onClick={() => setPromotion(null)}
          />
          <div
            className="absolute z-40 flex flex-col overflow-hidden rounded-[3px] bg-white shadow-[0_6px_24px_rgb(0_0_0/0.5)]"
            style={{
              width: `${cell}%`,
              left: `${(flip ? 7 - FILES.indexOf(promotion.to[0]!) : FILES.indexOf(promotion.to[0]!)) * cell}%`,
              top: 0,
            }}
          >
            {PROMOTIONS.map((p) => (
              <button
                key={p}
                className="aspect-square transition hover:bg-[#e5e5e5]"
                aria-label={t.promoteTo[p]}
                onClick={() => {
                  onMove({ ...promotion, promotion: p } satisfies ChessMove);
                  setPromotion(null);
                }}
              >
                <img
                  src={pieceImage(seat === 0 ? p.toUpperCase() : p)}
                  alt=""
                  className="size-full"
                />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
