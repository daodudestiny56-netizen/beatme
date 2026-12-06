import { randomBytes } from "node:crypto";

import { and, eq, gt, isNull } from "drizzle-orm";

import type { Db } from "../db/client.js";
import { authChallenges } from "../db/schema.js";

export const CHALLENGE_TTL_MS = 5 * 60_000;

/**
 * The text the wallet shows. It says plainly that signing costs nothing, and names the website
 * (as Sign-In with Ethereum does), so a sign-in request relayed by another site is recognisable.
 */
export function signInMessage(nonce: string, issuedAt: Date, website: string): string {
  return [
    "Sign in to BeatMe",
    "",
    "This only proves you own this wallet. It does not send a transaction or cost anything.",
    "",
    `Website: ${website}`,
    `Nonce: ${nonce}`,
    `Issued: ${issuedAt.toISOString()}`,
  ].join("\n");
}

export async function createChallenge(db: Db, now = new Date(), website = "BeatMe") {
  const nonce = randomBytes(16).toString("hex");
  const message = signInMessage(nonce, now, website);
  const expiresAt = new Date(now.getTime() + CHALLENGE_TTL_MS);
  await db.insert(authChallenges).values({ nonce, message, expiresAt });
  return { nonce, message, expiresAt };
}

/**
 * Marks the challenge in `message` as used, if it is ours, unused and unexpired. Returns false
 * otherwise. Atomic: two requests racing with the same signature cannot both succeed.
 */
export async function consumeChallenge(
  db: Db,
  message: string,
  now = new Date(),
): Promise<boolean> {
  const nonce = /^Nonce: ([0-9a-f]{32})$/m.exec(message)?.[1];
  if (!nonce) return false;
  const used = await db
    .update(authChallenges)
    .set({ usedAt: now })
    .where(
      and(
        eq(authChallenges.nonce, nonce),
        eq(authChallenges.message, message),
        isNull(authChallenges.usedAt),
        gt(authChallenges.expiresAt, now),
      ),
    )
    .returning({ nonce: authChallenges.nonce });
  return used.length === 1;
}
