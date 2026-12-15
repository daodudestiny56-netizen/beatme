import { z } from "zod";

import { BOUNTY_MAX, BOUNTY_MIN, BountyModeSchema, BountySchema } from "./bounty.js";
import { CkbAddressSchema, TimestampSchema } from "./common.js";
import { GameSnapshotSchema } from "./game.js";
import { GAMES, GameIdSchema, TimeControlSchema } from "./games.js";
import { ShannonsSchema } from "./money.js";
import {
  ConfirmShopPurchaseRequestSchema,
  CreateShopPurchaseRequestSchema,
  CreateShopPurchaseResponseSchema,
  PhoneFaucetClaimRequestSchema,
  PhoneFaucetClaimResponseSchema,
  ShopCatalogResponseSchema,
  ShopLibraryRequestSchema,
  ShopLibraryResponseSchema,
  ShopPurchaseResponseSchema,
} from "./shop.js";
import { MeSchema } from "./user.js";
import { WalletSchema, WalletTxnSchema } from "./wallet.js";

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export const AuthChallengeResponseSchema = z.object({
  nonce: z.string().min(16),
  /** The exact text the wallet must sign. */
  message: z.string(),
  expiresAt: TimestampSchema,
});

/** A CCC `Signature` from `signer.signMessage(message)`. */
export const WalletSignatureSchema = z.object({
  signature: z.string().min(1),
  identity: z.string().min(1),
  signType: z.string().min(1),
});

export const JoyIdLoginRequestSchema = z.object({
  address: CkbAddressSchema,
  message: z.string().min(1),
  signature: WalletSignatureSchema,
});

export const MeResponseSchema = z.object({ me: MeSchema });

export const ConfirmAgeRequestSchema = z.object({ confirmed: z.literal(true) });

/** Letters in any script (with tone marks), digits, spaces and ' . _ - ; 2 to 24 characters. */
export const DisplayNameSchema = z
  .string()
  .trim()
  .min(2, "Use at least 2 characters")
  .max(24, "Use at most 24 characters")
  .regex(/^[\p{L}\p{N}][\p{L}\p{M}\p{N} '._-]*$/u, "Use letters, numbers, spaces, ' . _ or -");

export const UpdateProfileRequestSchema = z.object({ displayName: DisplayNameSchema });

/** The signed-in player's record. Void games (no-shows, flagged) are not counted. */
export const PlayerStatsSchema = z.object({
  played: z.number().int().nonnegative(),
  won: z.number().int().nonnegative(),
  lost: z.number().int().nonnegative(),
  drawn: z.number().int().nonnegative(),
  /** Bounties this player won and was paid over Fiber. */
  earned: ShannonsSchema,
});
export type PlayerStats = z.infer<typeof PlayerStatsSchema>;

// ---------------------------------------------------------------------------
// Wallet
// ---------------------------------------------------------------------------

export const WalletResponseSchema = z.object({
  wallet: WalletSchema,
  /** The 20 most recent transactions, newest first. */
  recent: z.array(WalletTxnSchema).max(20),
});

export const WalletTxnResponseSchema = z.object({ txn: WalletTxnSchema });

/** Withdrawals always go to the user's own sign-in address. */
export const WithdrawRequestSchema = z.object({ amount: ShannonsSchema });

// ---------------------------------------------------------------------------
// Bounties and games
// ---------------------------------------------------------------------------

export const CreateBountyRequestSchema = z
  .object({
    gameId: GameIdSchema,
    /** "0" for free play. */
    amount: ShannonsSchema,
    mode: BountyModeSchema,
    /** Each player's clock. Defaults to the game's standard clock. */
    clock: TimeControlSchema.optional(),
  })
  .superRefine((req, ctx) => {
    const amount = BigInt(req.amount);
    if (amount === 0n) return;
    if (!GAMES[req.gameId].bountyAllowed) {
      ctx.addIssue({
        code: "custom",
        path: ["amount"],
        message: `${GAMES[req.gameId].name} is free play only`,
      });
    } else if (amount < BOUNTY_MIN || amount > BOUNTY_MAX) {
      ctx.addIssue({
        code: "custom",
        path: ["amount"],
        message: "Bounty must be between 1 and 1,000 CKB",
      });
    }
  });

export const BountyResponseSchema = z.object({ bounty: BountySchema });
/**
 * Where to send on-chain CKB to fund the game wallet. `pending` is CKB that arrived on-chain but
 * did not fit in the wallet's Fiber channel yet; it is credited as soon as there is room.
 */
export const DepositInfoSchema = z.object({
  address: CkbAddressSchema,
  pending: ShannonsSchema,
  /** The address is watched until then; opening the deposit screen again extends it. */
  watchingUntil: TimestampSchema,
});
export type DepositInfo = z.infer<typeof DepositInfoSchema>;

export const BountyListResponseSchema = z.object({ bounties: z.array(BountySchema) });

/**
 * Public proof of how a paid bounty moved over Fiber: the hold invoice's payment hash, every
 * Fiber step with its time, and, once the bounty is settled or released, the preimage. Anyone
 * can check that sha256(preimage) equals the payment hash.
 */
export const BountyReceiptSchema = z.object({
  bountyId: z.string(),
  amount: ShannonsSchema,
  status: BountySchema.shape.status,
  paymentHash: z.string().nullable(),
  invoice: z.string().nullable(),
  preimage: z.string().nullable(),
  events: z.array(
    z.object({
      kind: z.enum(["invoice", "send", "poll", "settle", "cancel"]),
      fiberStatus: z.string(),
      at: TimestampSchema,
    }),
  ),
});
export type BountyReceipt = z.infer<typeof BountyReceiptSchema>;
export const BountyReceiptResponseSchema = z.object({ receipt: BountyReceiptSchema });
export const GameResponseSchema = z.object({ game: GameSnapshotSchema });

// ---------------------------------------------------------------------------
// Route table: the single list of endpoints that the server and web client share.
// ---------------------------------------------------------------------------

interface Route {
  method: "GET" | "POST";
  path: string;
  /** Whether the request needs a signed-in session. */
  auth: boolean;
  request: z.ZodType | null;
  response: z.ZodType | null;
}

export const API_ROUTES = {
  authChallenge: {
    method: "POST",
    path: "/auth/challenge",
    auth: false,
    request: null,
    response: AuthChallengeResponseSchema,
  },
  authJoyId: {
    method: "POST",
    path: "/auth/joyid",
    auth: false,
    request: JoyIdLoginRequestSchema,
    response: MeResponseSchema,
  },
  authLogout: { method: "POST", path: "/auth/logout", auth: true, request: null, response: null },
  me: { method: "GET", path: "/me", auth: true, request: null, response: MeResponseSchema },
  confirmAge: {
    method: "POST",
    path: "/me/age",
    auth: true,
    request: ConfirmAgeRequestSchema,
    response: MeResponseSchema,
  },
  updateProfile: {
    method: "POST",
    path: "/me/profile",
    auth: true,
    request: UpdateProfileRequestSchema,
    response: MeResponseSchema,
  },
  myStats: {
    method: "GET",
    path: "/me/stats",
    auth: true,
    request: null,
    response: z.object({ stats: PlayerStatsSchema }),
  },
  myBounties: {
    method: "GET",
    path: "/me/bounties",
    auth: true,
    request: null,
    response: BountyListResponseSchema,
  },
  wallet: {
    method: "GET",
    path: "/wallet",
    auth: true,
    request: null,
    response: WalletResponseSchema,
  },
  faucet: {
    method: "POST",
    path: "/wallet/faucet",
    auth: true,
    request: null,
    response: WalletTxnResponseSchema,
  },
  phoneFaucetClaim: {
    method: "POST",
    path: "/phone-faucet/claim",
    auth: false,
    request: PhoneFaucetClaimRequestSchema,
    response: PhoneFaucetClaimResponseSchema,
  },
  withdraw: {
    method: "POST",
    path: "/wallet/withdraw",
    auth: true,
    request: WithdrawRequestSchema,
    response: WalletTxnResponseSchema,
  },
  deposit: {
    method: "GET",
    path: "/wallet/deposit",
    auth: true,
    request: null,
    response: z.object({ deposit: DepositInfoSchema }),
  },
  shopCatalog: {
    method: "GET",
    path: "/shop/catalog",
    auth: false,
    request: null,
    response: ShopCatalogResponseSchema,
  },
  shopLibrary: {
    method: "POST",
    path: "/shop/library",
    auth: false,
    request: ShopLibraryRequestSchema,
    response: ShopLibraryResponseSchema,
  },
  createShopPurchase: {
    method: "POST",
    path: "/shop/purchases",
    auth: false,
    request: CreateShopPurchaseRequestSchema,
    response: CreateShopPurchaseResponseSchema,
  },
  confirmShopPurchase: {
    method: "POST",
    path: "/shop/purchases/:id/confirm",
    auth: false,
    request: ConfirmShopPurchaseRequestSchema,
    response: ShopPurchaseResponseSchema,
  },
  createBounty: {
    method: "POST",
    path: "/bounties",
    auth: true,
    request: CreateBountyRequestSchema,
    response: BountyResponseSchema,
  },
  openBounties: {
    method: "GET",
    path: "/bounties/open",
    auth: false,
    request: null,
    response: BountyListResponseSchema,
  },
  getBounty: {
    method: "GET",
    path: "/bounties/:id",
    auth: false,
    request: null,
    response: BountyResponseSchema,
  },
  bountyReceipt: {
    method: "GET",
    path: "/bounties/:id/receipt",
    auth: false,
    request: null,
    response: BountyReceiptResponseSchema,
  },
  acceptBounty: {
    method: "POST",
    path: "/bounties/:id/accept",
    auth: true,
    request: null,
    response: BountyResponseSchema,
  },
  cancelBounty: {
    method: "POST",
    path: "/bounties/:id/cancel",
    auth: true,
    request: null,
    response: BountyResponseSchema,
  },
  getGame: {
    method: "GET",
    path: "/games/:id",
    auth: true,
    request: null,
    response: GameResponseSchema,
  },
} as const satisfies Record<string, Route>;

export type ApiRouteName = keyof typeof API_ROUTES;

type Schema<T> = T extends z.ZodType ? z.infer<T> : undefined;
export type ApiRequest<N extends ApiRouteName> = Schema<(typeof API_ROUTES)[N]["request"]>;
export type ApiResponse<N extends ApiRouteName> = Schema<(typeof API_ROUTES)[N]["response"]>;

/** Fills path parameters: apiPath("/bounties/:id", { id: "b1" }) -> "/bounties/b1". */
export function apiPath(path: string, params: Readonly<Record<string, string>> = {}): string {
  return path.replace(/:([a-zA-Z]+)/g, (_, name: string) => {
    const value = params[name];
    if (value === undefined) throw new Error(`Missing path parameter "${name}" for ${path}`);
    return encodeURIComponent(value);
  });
}
