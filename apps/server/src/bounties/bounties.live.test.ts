/**
 * The bounty service against the real local testnet nodes (infra/fiber). Skipped unless
 * FIBER_LIVE=1. Needs `pnpm fiber start` running.
 *
 *   FIBER_LIVE=1 pnpm vitest run --project server src/bounties/bounties.live
 *
 * Challenger: wallet-2. Opponent: wallet-1. Each run plays one 10 CKB bounty the opponent wins
 * (settled) and one the challenger wins (released).
 */
import { SHANNONS_PER_CKB, type GameOutcome, type Seat } from "@beatme/shared";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Database } from "../db/client.js";
import { users, walletNodes } from "../db/schema.js";
import type { FiberApi } from "../fiber/client.js";
import { fiberDirectory, syncWalletNodes } from "../fiber/nodes.js";
import { PreimageBox } from "../fiber/preimage-box.js";
import { TEST_PREIMAGE_KEY, testConfig } from "../testing/config.js";
import { createTestDatabase } from "../testing/db.js";
import type { UserRow } from "../users/service.js";
import { WalletService } from "../wallet/service.js";
import { BountyService } from "./service.js";

const live = process.env.FIBER_LIVE === "1";
const BOUNTY = 10n * SHANNONS_PER_CKB;

describe.skipIf(!live)("bounties on testnet", () => {
  let database: Database;
  let service: BountyService;
  let challenger: UserRow;
  let opponent: UserRow;
  let challengerNode: FiberApi;
  let opponentNode: FiberApi;

  const spendable = async (node: FiberApi) => {
    const channels = await node.listChannels();
    return channels.reduce((sum, c) => sum + c.localBalance, 0n);
  };
  const held = async (node: FiberApi) =>
    (await node.listChannels()).reduce((sum, c) => sum + c.offeredTlcBalance, 0n);

  beforeAll(async () => {
    database = await createTestDatabase();
    const config = testConfig({
      WALLET_NODES: "wallet-1=http://127.0.0.1:8237,wallet-2=http://127.0.0.1:8247",
    });
    const fiber = fiberDirectory(config);
    const log = { info: () => undefined, warn: console.warn, error: console.error };
    expect(await syncWalletNodes(database.db, fiber, config.WALLET_NODES, log)).toBe(2);
    const node = async (name: string) =>
      (await database.db.select().from(walletNodes).where(eq(walletNodes.name, name)))[0]!;
    const makeUser = async (name: string, walletName: string) =>
      (
        await database.db
          .insert(users)
          .values({
            address: `ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsq${name}live`,
            displayName: name,
            ageConfirmed: true,
            walletNodeId: (await node(walletName)).id,
          })
          .returning()
      )[0]!;
    challenger = await makeUser("challenger", "wallet-2");
    opponent = await makeUser("opponent", "wallet-1");
    challengerNode = fiber.node("http://127.0.0.1:8247");
    opponentNode = fiber.node("http://127.0.0.1:8237");
    const wallet = new WalletService({ db: database.db, config, fiber, onchain: null, log });
    service = new BountyService({
      db: database.db,
      config,
      fiber,
      wallet,
      box: new PreimageBox(TEST_PREIMAGE_KEY),
      log,
    });
  });

  afterAll(() => database.close());

  async function play(winner: "opponent" | "challenger") {
    const before = {
      challenger: await spendable(challengerNode),
      opponent: await spendable(opponentNode),
    };
    const posted = await service.create(challenger, {
      gameId: "chess",
      amount: BOUNTY.toString(),
      mode: "friend",
    });
    const locked = await service.accept(opponent, posted.id);
    expect(locked.status).toBe("locked");
    expect(await held(challengerNode)).toBe(BOUNTY);

    await service.startGame(posted.id);
    const seat: Seat =
      winner === "opponent" ? (locked.challengerSeat === 0 ? 1 : 0) : locked.challengerSeat;
    const outcome: GameOutcome = { kind: "win", winner: seat, reason: "rules" };
    const done = await service.finishGame(posted.id, outcome);

    expect(done.status).toBe(winner === "opponent" ? "paid" : "released");
    expect(await held(challengerNode)).toBe(0n);
    const delta = winner === "opponent" ? BOUNTY : 0n;
    expect(await spendable(challengerNode)).toBe(before.challenger - delta);
    expect(await spendable(opponentNode)).toBe(before.opponent + delta);
  }

  for (const run of [1, 2, 3]) {
    it(`run ${run}: the opponent wins and is paid`, () => play("opponent"), 120_000);
    it(
      `run ${run}: the challenger wins and the bounty is released`,
      () => play("challenger"),
      120_000,
    );
  }
});
