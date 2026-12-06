import { bountyCapFor, type Me } from "@beatme/shared";
import { eq, isNull } from "drizzle-orm";

import type { Db } from "../db/client.js";
import { users, walletNodes } from "../db/schema.js";

export type UserRow = typeof users.$inferSelect;

/** A friendly default name from the end of the address, e.g. "Player 7f3a9c". */
export const defaultDisplayName = (address: string) => `Player ${address.slice(-6)}`;

export function toMe(user: UserRow): Me {
  return {
    id: user.id,
    displayName: user.displayName,
    address: user.address,
    createdAt: user.createdAt.toISOString(),
    wallet: user.walletNodeId ? "assigned" : "waitlisted",
    ageConfirmed: user.ageConfirmed,
    bountyCap: bountyCapFor(user.createdAt).toString(),
  };
}

/**
 * Finds the user for an address, creating them on first sign-in. A user without a wallet node
 * gets the first free one; if none is free they stay on the waiting list until one is.
 */
export async function signInUser(db: Db, address: string): Promise<UserRow> {
  return db.transaction(async (tx) => {
    let [user] = await tx.select().from(users).where(eq(users.address, address)).limit(1);
    user ??= (
      await tx
        .insert(users)
        .values({ address, displayName: defaultDisplayName(address) })
        .onConflictDoNothing({ target: users.address })
        .returning()
    )[0];
    // A parallel first sign-in may have inserted the row; read it back.
    user ??= (await tx.select().from(users).where(eq(users.address, address)).limit(1))[0]!;
    if (user.walletNodeId) return user;

    const [free] = await tx
      .select({ id: walletNodes.id })
      .from(walletNodes)
      .leftJoin(users, eq(users.walletNodeId, walletNodes.id))
      .where(isNull(users.id))
      .orderBy(walletNodes.createdAt)
      .limit(1)
      .for("update", { of: walletNodes, skipLocked: true });
    if (!free) return user;

    const [assigned] = await tx
      .update(users)
      .set({ walletNodeId: free.id })
      .where(eq(users.id, user.id))
      .returning();
    return assigned!;
  });
}

export async function confirmAge(db: Db, userId: string): Promise<UserRow> {
  const [user] = await db
    .update(users)
    .set({ ageConfirmed: true })
    .where(eq(users.id, userId))
    .returning();
  return user!;
}
