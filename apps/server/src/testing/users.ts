import { randomBytes } from "node:crypto";

import { SESSION_COOKIE, createSession } from "../auth/sessions.js";
import type { Db } from "../db/client.js";
import { users, walletNodes } from "../db/schema.js";

/**
 * Creates a signed-in user directly in the database (sign-in itself is tested in auth.test.ts).
 * With `walletRpcUrl`, the user also gets a hosted wallet node at that URL.
 */
export async function signedInUser(db: Db, { walletRpcUrl }: { walletRpcUrl?: string } = {}) {
  const tag = randomBytes(4).toString("hex");
  let walletNodeId: string | null = null;
  if (walletRpcUrl) {
    const [node] = await db
      .insert(walletNodes)
      .values({ name: `node-${tag}`, rpcUrl: walletRpcUrl, pubkey: `02${tag}` })
      .returning();
    walletNodeId = node!.id;
  }
  const [user] = await db
    .insert(users)
    .values({
      address: `ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsq${tag}test`,
      displayName: `Tester ${tag}`,
      ageConfirmed: true,
      walletNodeId,
    })
    .returning();
  const { token } = await createSession(db, user!.id, 60 * 60_000);
  return { user: user!, cookies: { [SESSION_COOKIE]: token } };
}
