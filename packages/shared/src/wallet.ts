import { z } from "zod";

import { IdSchema, TimestampSchema } from "./common.js";
import { SHANNONS_PER_CKB, ShannonsSchema } from "./money.js";

export const WalletSchema = z.object({
  /** Spendable balance on the user's side of their Fiber channel. */
  available: ShannonsSchema,
  /** Outgoing bounties currently locked in hold invoices. Not spendable until released. */
  locked: ShannonsSchema,
  /** Hosted mode: we run the user's Fiber node, so the wallet is custodial. */
  mode: z.literal("hosted"),
  network: z.literal("testnet"),
});
export type Wallet = z.infer<typeof WalletSchema>;

export const WALLET_TXN_KINDS = [
  "faucet",
  "deposit",
  "withdraw",
  "bounty_locked",
  "bounty_released",
  "bounty_paid_out",
  "bounty_won",
] as const;
export const WalletTxnKindSchema = z.enum(WALLET_TXN_KINDS);
export type WalletTxnKind = z.infer<typeof WalletTxnKindSchema>;

export const WalletTxnStatusSchema = z.enum(["pending", "succeeded", "failed"]);
export type WalletTxnStatus = z.infer<typeof WalletTxnStatusSchema>;

export const WalletTxnSchema = z.object({
  id: IdSchema,
  kind: WalletTxnKindSchema,
  amount: ShannonsSchema,
  status: WalletTxnStatusSchema,
  bountyId: IdSchema.nullable(),
  /** On-chain transaction hash for withdrawals, for an explorer link. */
  reference: z.string().nullable(),
  createdAt: TimestampSchema,
});
export type WalletTxn = z.infer<typeof WalletTxnSchema>;

/** Withdrawals create an ordinary CKB cell, which must hold at least 61 CKB. */
export const MIN_WITHDRAW = 61n * SHANNONS_PER_CKB;
