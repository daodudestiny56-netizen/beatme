/** A player's win/loss record and what they have earned, from their finished games. */
import type { GameOutcome, PlayerStats } from "@beatme/shared";
import { and, eq, or } from "drizzle-orm";

import type { Db } from "../db/client.js";
import { bounties, games } from "../db/schema.js";

export async function playerStats(db: Db, userId: string): Promise<PlayerStats> {
  const rows = await db
    .select({
      outcome: games.outcome,
      challengerId: bounties.challengerId,
      challengerSeat: bounties.challengerSeat,
      amount: bounties.amount,
      status: bounties.status,
    })
    .from(games)
    .innerJoin(bounties, eq(bounties.id, games.bountyId))
    .where(
      and(
        eq(games.status, "finished"),
        or(eq(bounties.challengerId, userId), eq(bounties.opponentId, userId)),
      ),
    );

  const stats = { played: 0, won: 0, lost: 0, drawn: 0 };
  let earned = 0n;
  for (const row of rows) {
    const outcome = row.outcome as GameOutcome | null;
    if (!outcome || outcome.kind === "void") continue;
    stats.played++;
    if (outcome.kind === "draw") {
      stats.drawn++;
      continue;
    }
    const isChallenger = row.challengerId === userId;
    const mySeat = isChallenger ? row.challengerSeat : 1 - row.challengerSeat;
    if (outcome.winner === mySeat) {
      stats.won++;
      // Only the opponent is ever paid: a winning challenger just gets their own CKB back.
      if (!isChallenger && row.status === "paid") earned += row.amount;
    } else {
      stats.lost++;
    }
  }
  return { ...stats, earned: earned.toString() };
}
