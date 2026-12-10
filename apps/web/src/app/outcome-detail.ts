/**
 * The game rules describe how a game ended in English ("checkmate", "12 discs to 8"). This puts
 * that detail into the player's language, and falls back to the English text if it is unknown.
 */
import type { Messages } from "../i18n/en/index.js";

const PATTERNS: readonly [RegExp, (m: Messages, n: number[]) => string][] = [
  [/^(\d+) discs to (\d+)$/, (m, [a, b]) => m.play.outcomeCounts.discsTo(a!, b!)],
  [/^(\d+) discs each$/, (m, [a]) => m.play.outcomeCounts.discsEach(a!)],
  [/^(\d+) boxes to (\d+)$/, (m, [a, b]) => m.play.outcomeCounts.boxesTo(a!, b!)],
  [/^(\d+) boxes each$/, (m, [a]) => m.play.outcomeCounts.boxesEach(a!)],
  [/^(\d+)-(\d+)$/, (m, [a, b]) => m.play.outcomeCounts.score(a!, b!)],
  [/^(\d+) rounds, (\d+)-(\d+)$/, (m, [r, a, b]) => m.play.outcomeCounts.roundsScore(r!, a!, b!)],
  [/^(\d+) moves without a capture$/, (m, [a]) => m.play.outcomeCounts.movesWithoutCapture(a!)],
];

export function outcomeDetail(m: Messages, detail: string): string {
  const fixed: Record<string, string> = m.play.outcomeDetails;
  if (Object.hasOwn(fixed, detail)) return fixed[detail]!;
  for (const [pattern, format] of PATTERNS) {
    const match = pattern.exec(detail);
    if (match) return format(m, match.slice(1).map(Number));
  }
  return detail;
}
