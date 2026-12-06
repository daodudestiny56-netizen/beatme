import { createHash, randomBytes } from "node:crypto";

import { and, eq, gt, lt } from "drizzle-orm";

import type { Db } from "../db/client.js";
import { authChallenges, sessions, users } from "../db/schema.js";

export const SESSION_COOKIE = "beatme_session";

/** We store only this hash, so a database leak cannot be used to sign in. */
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(db: Db, userId: string, ttlMs: number, now = new Date()) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now.getTime() + ttlMs);
  await db.insert(sessions).values({ tokenHash: hashToken(token), userId, expiresAt });
  return { token, expiresAt };
}

/** The signed-in user for a cookie token, or null if it is unknown or expired. */
export async function userForToken(db: Db, token: string, now = new Date()) {
  const [row] = await db
    .select({ user: users })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, now)))
    .limit(1);
  return row?.user ?? null;
}

export async function deleteSession(db: Db, token: string) {
  await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
}

/** Deletes expired sessions and sign-in challenges, so the tables do not grow forever. */
export async function pruneExpiredAuth(db: Db, now = new Date()) {
  const gone = await db
    .delete(sessions)
    .where(lt(sessions.expiresAt, now))
    .returning({ id: sessions.tokenHash });
  const stale = await db
    .delete(authChallenges)
    .where(lt(authChallenges.expiresAt, now))
    .returning({ nonce: authChallenges.nonce });
  return { sessions: gone.length, challenges: stale.length };
}
