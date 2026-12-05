import { runMatch, type ScriptedMove } from "@beatme/engine";
import { testGameModule } from "@beatme/engine/testing";
import { describe, expect, it } from "vitest";

import { chess, type ChessState } from "./index.js";

testGameModule(chess, {
  malformedMoves: [
    "e2e4",
    { from: "e2" },
    { from: "e9", to: "e4" },
    { from: "E2", to: "E4" },
    { from: "e7", to: "e8", promotion: "k" },
    null,
  ],
  // chess.js takes ~4 ms to analyse a position, so random games are slow (~1.3 s each).
  // 12 games still check ~4,000 positions; the checkmate tests below cover both sides winning.
  playouts: 12,
  maxMoves: 1_500,
});

/** Turns "e2e4 e7e5 ..." into alternating scripted moves, starting with white (seat 0). */
function line(uci: string): ScriptedMove[] {
  return uci.split(" ").map((m, i) => ({
    seat: (i % 2) as 0 | 1,
    move: { from: m.slice(0, 2), to: m.slice(2, 4), ...(m[4] ? { promotion: m[4] } : {}) },
  }));
}

/** A state set up from a FEN, for endgame positions. */
const fromFen = (fen: string): ChessState => ({
  fen,
  san: [],
  lastMove: null,
  seen: { [fen.split(" ").slice(0, 4).join(" ")]: 1 },
});

describe("chess rules", () => {
  it("white moves first", () => {
    expect(chess.toMove(chess.init(""))).toEqual([0]);
    expect(chess.legalMoves(chess.init(""), 0)).toHaveLength(20);
  });

  it("ends in checkmate (fool's mate): black wins", () => {
    const { result, state } = runMatch(chess, "", line("f2f3 e7e5 g2g4 d8h4"));
    expect(result).toEqual({ status: "win", winner: 1, detail: "checkmate" });
    expect(chess.view(state as ChessState, 0)).toMatchObject({
      inCheck: true,
      san: ["f3", "e5", "g4", "Qh4#"],
    });
  });

  it("ends in checkmate (scholar's mate): white wins", () => {
    const { result } = runMatch(chess, "", line("e2e4 e7e5 f1c4 b8c6 d1h5 g8f6 h5f7"));
    expect(result).toEqual({ status: "win", winner: 0, detail: "checkmate" });
  });

  it("draws on stalemate", () => {
    const state = fromFen("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1");
    expect(chess.result(state)).toEqual({ status: "draw", detail: "stalemate" });
    expect(chess.toMove(state)).toEqual([]);
  });

  it("draws on insufficient material", () => {
    expect(chess.result(fromFen("8/8/4k3/8/8/4K3/8/8 w - - 0 1"))).toEqual({
      status: "draw",
      detail: "insufficient material",
    });
  });

  it("draws on threefold repetition", () => {
    const { result } = runMatch(chess, "", line("g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8"));
    expect(result).toEqual({ status: "draw", detail: "threefold repetition" });
  });

  it("draws by the fifty-move rule", () => {
    expect(chess.result(fromFen("8/8/4k3/8/8/4K3/8/R7 w - - 100 80"))).toEqual({
      status: "draw",
      detail: "fifty-move rule",
    });
  });

  it("requires a promotion piece and allows under-promotion", () => {
    const state = fromFen("8/4P2k/8/8/8/8/8/4K3 w - - 0 1");
    expect(chess.validate(state, { from: "e7", to: "e8" }, 0)).toBe("Choose a piece to promote to");
    expect(chess.validate(state, { from: "e7", to: "e8", promotion: "n" }, 0)).toBeNull();
    const promoted = chess.apply(state, { from: "e7", to: "e8", promotion: "n" }, 0);
    expect(promoted.fen.startsWith("4N3/")).toBe(true);
    expect(promoted.san).toEqual(["e8=N"]);
  });

  it("rejects illegal moves, including moving into check", () => {
    const start = chess.init("");
    expect(chess.validate(start, { from: "e2", to: "e5" }, 0)).toBe("That move is not allowed");
    // An undefended rook next to the king can be captured.
    const looseRook = fromFen("4k3/8/8/8/8/8/4r3/4K3 w - - 0 1");
    expect(chess.validate(looseRook, { from: "e1", to: "e2" }, 0)).toBeNull();
    // A rook on d2 covers e2, so the king may not step there.
    const covered = fromFen("4k3/8/8/8/8/8/3r4/4K3 w - - 0 1");
    expect(chess.validate(covered, { from: "e1", to: "e2" }, 0)).toBe("That move is not allowed");
  });

  it("supports castling and en passant", () => {
    const castled = runMatch(chess, "", line("e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 e1g1"));
    expect((castled.state as ChessState).san.at(-1)).toBe("O-O");

    const ep = runMatch(chess, "", line("e2e4 a7a6 e4e5 d7d5 e5d6"));
    expect((ep.state as ChessState).san.at(-1)).toBe("exd6");
  });

  it("shows both players the same board", () => {
    const { state } = runMatch(chess, "", line("e2e4 e7e5"));
    expect(chess.view(state as ChessState, 0)).toEqual(chess.view(state as ChessState, 1));
    expect(chess.view(state as ChessState, 0).lastMove).toEqual({ from: "e7", to: "e5" });
  });
});
