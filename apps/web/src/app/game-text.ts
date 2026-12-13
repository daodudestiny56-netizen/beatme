/** Game wording shared by the hosted game page and phone mode: clocks and results. */
import type { GameOutcome, Seat } from "@beatme/shared";

import type { Messages } from "../i18n/en/index.js";
import { outcomeDetail } from "./outcome-detail.js";

export const fmtClock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export function outcomeText(
  m: Messages,
  outcome: GameOutcome,
  mySeat: Seat | null,
): { title: string; detail: string } {
  const t = m.play.outcome;
  if (outcome.kind === "void") return { title: t.gameVoid, detail: t.void[outcome.reason] };
  if (outcome.kind === "draw")
    return {
      title: t.draw,
      detail:
        outcome.detail !== undefined
          ? outcomeDetail(m, outcome.detail)
          : outcome.reason === "agreement"
            ? t.agreedDraw
            : "",
    };
  const why = {
    rules: outcome.detail !== undefined ? outcomeDetail(m, outcome.detail) : t.won,
    resign: t.resign,
    timeout: t.timeout,
    abandon: t.abandon,
  }[outcome.reason];
  if (mySeat === null) return { title: t.seatWins(outcome.winner + 1), detail: why };
  return outcome.winner === mySeat
    ? { title: t.youWon, detail: why }
    : { title: t.youLost, detail: why };
}
