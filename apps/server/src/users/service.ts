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
    wallet: user.walletNodeId ? "assigned" : "unassigned",
    ageConfirmed: user.ageConfirmed,
    bountyCap: bountyCapFor(user.createdAt).toString(),
  };
}

/**
 * Finds the user for an address, creating them on first sign-in. Signing in does not hand out a
 * wallet node: that happens on first real use (`assignWalletNode`), so accounts made only to sign
 * in cannot use up the nodes.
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
    return user;
  });
}

/**
 * Gives the user the first free wallet node, if they have none yet. Returns their node id, or
 * null when every node is taken. Safe under concurrency: nodes are claimed with SKIP LOCKED.
 */
export async function assignWalletNode(db: Db, userId: string): Promise<string | null> {
  // Two transactions can both see the same node as free (the "is it taken?" check reads users
  // from the statement's snapshot, while SKIP LOCKED only guards the node row). The unique
  // index on users.wallet_node_id stops a double assignment; the loser simply tries again.
  for (let attempt = 0; ; attempt++) {
    try {
      return await tryAssignWalletNode(db, userId);
    } catch (error) {
      if (attempt < 5 && isUniqueViolation(error)) continue;
      throw error;
    }
  }
}

function isUniqueViolation(error: unknown): boolean {
  for (let e: unknown = error; e; e = (e as { cause?: unknown }).cause) {
    if ((e as { code?: string }).code === "23505") return true;
  }
  return false;
}

async function tryAssignWalletNode(db: Db, userId: string): Promise<string | null> {
  return db.transaction(async (tx) => {
    const [user] = await tx.select().from(users).where(eq(users.id, userId)).limit(1).for("update");
    if (!user) return null;
    if (user.walletNodeId) return user.walletNodeId;

    const [free] = await tx
      .select({ id: walletNodes.id })
      .from(walletNodes)
      .leftJoin(users, eq(users.walletNodeId, walletNodes.id))
      .where(isNull(users.id))
      .orderBy(walletNodes.createdAt)
      .limit(1)
      .for("update", { of: walletNodes, skipLocked: true });
    if (!free) return null;

    await tx.update(users).set({ walletNodeId: free.id }).where(eq(users.id, user.id));
    return free.id;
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

export async function renameUser(db: Db, userId: string, displayName: string): Promise<UserRow> {
  const [user] = await db
    .update(users)
    .set({ displayName })
    .where(eq(users.id, userId))
    .returning();
  return user!;
}
