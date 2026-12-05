import type { GameModule, RulesResult } from "@beatme/engine";
import type { Seat } from "@beatme/shared";
import { Chess } from "chess.js";
import { z } from "zod";

/** Seat 0 plays white and moves first. */
const SQUARE = /^[a-h][1-8]$/;

export const ChessMoveSchema = z.object({
  from: z.string().regex(SQUARE),
  to: z.string().regex(SQUARE),
  promotion: z.enum(["q", "r", "b", "n"]).optional(),
});
export type ChessMove = z.infer<typeof ChessMoveSchema>;

export interface ChessState {
  fen: string;
  /** Moves so far in standard algebraic notation, for the move list. */
  san: string[];
  lastMove: { from: string; to: string } | null;
  /** How often each position (FEN without move counters) has occurred, for threefold repetition. */
  seen: Record<string, number>;
}

export interface ChessView {
  fen: string;
  san: string[];
  lastMove: { from: string; to: string } | null;
  inCheck: boolean;
}

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

/** The position part of a FEN: pieces, side to move, castling rights and en passant square. */
const positionKey = (fen: string): string => fen.split(" ").slice(0, 4).join(" ");

/** Everything the rules need to know about one position, computed once. */
interface Analysis {
  seat: Seat;
  moves: ChessMove[];
  inCheck: boolean;
  insufficientMaterial: boolean;
  fiftyMoves: boolean;
}

// Generating legal moves is the expensive part of chess.js, and the server asks about the same
// position several times per move (toMove, validate, result, view). Cache the analysis by FEN.
const analyses = new Map<string, Analysis>();
function analyse(fen: string): Analysis {
  let analysis = analyses.get(fen);
  if (!analysis) {
    const board = new Chess(fen);
    analysis = {
      seat: board.turn() === "w" ? 0 : 1,
      moves: board
        .moves({ verbose: true })
        .map(({ from, to, promotion }) =>
          promotion ? { from, to, promotion: promotion as ChessMove["promotion"] } : { from, to },
        ),
      inCheck: board.inCheck(),
      insufficientMaterial: board.isInsufficientMaterial(),
      fiftyMoves: board.isDrawByFiftyMoves(),
    };
    // Shared between callers, so freeze it: nobody may change a cached move list.
    analysis.moves.forEach((move) => Object.freeze(move));
    Object.freeze(analysis.moves);
    if (analyses.size >= 1024) analyses.delete(analyses.keys().next().value!);
    analyses.set(fen, analysis);
  }
  return analysis;
}

function result(state: ChessState): RulesResult {
  const { seat, moves, inCheck, insufficientMaterial, fiftyMoves } = analyse(state.fen);
  if (moves.length === 0) {
    return inCheck
      ? { status: "win", winner: seat === 0 ? 1 : 0, detail: "checkmate" }
      : { status: "draw", detail: "stalemate" };
  }
  if (insufficientMaterial) return { status: "draw", detail: "insufficient material" };
  if ((state.seen[positionKey(state.fen)] ?? 0) >= 3) {
    return { status: "draw", detail: "threefold repetition" };
  }
  if (fiftyMoves) return { status: "draw", detail: "fifty-move rule" };
  return { status: "ongoing" };
}

const legalMoves = (state: ChessState): ChessMove[] => analyse(state.fen).moves;

export const chess: GameModule<ChessState, ChessMove, ChessView> = {
  id: "chess",
  moveSchema: ChessMoveSchema,

  init: () => ({ fen: START_FEN, san: [], lastMove: null, seen: { [positionKey(START_FEN)]: 1 } }),

  toMove: (state) => (result(state).status === "ongoing" ? [analyse(state.fen).seat] : []),

  legalMoves,

  validate(state, move) {
    const legal = legalMoves(state).some(
      (m) => m.from === move.from && m.to === move.to && m.promotion === move.promotion,
    );
    if (legal) return null;
    const needsPromotion = legalMoves(state).some(
      (m) => m.from === move.from && m.to === move.to && m.promotion !== undefined,
    );
    return needsPromotion ? "Choose a piece to promote to" : "That move is not allowed";
  },

  apply(state, move) {
    const chess = new Chess(state.fen);
    const played = chess.move(move);
    const fen = chess.fen();
    const key = positionKey(fen);
    return {
      fen,
      san: [...state.san, played.san],
      lastMove: { from: played.from, to: played.to },
      seen: { ...state.seen, [key]: (state.seen[key] ?? 0) + 1 },
    };
  },

  result,

  view: (state) => ({
    fen: state.fen,
    san: state.san,
    lastMove: state.lastMove,
    inCheck: analyse(state.fen).inCheck,
  }),
};
