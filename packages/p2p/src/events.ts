/**
 * The Nostr events phone-mode players exchange. Every game event is a regular (stored) event of
 * kind GAME_KIND whose content is one of the JSON shapes below; presence is ephemeral.
 */
import { GameIdSchema, ShannonsSchema, TimeControlSchema, type GameId } from "@beatme/shared";
import type { Event } from "nostr-tools/core";
import { z } from "zod";

/** "I'm here": ephemeral, so relays pass it on but never store it. */
export const PRESENCE_KIND = 20420;
/** Challenges, invoices and moves: stored, so a phone that reconnects can catch up. */
export const GAME_KIND = 7420;
/** Every BeatMe event carries this tag, so relays and clients can filter for us. */
export const APP_TAG = ["t", "beatme"] as const;

/**
 * Games both phones can run from the same signed moves. Battleship (hidden fleets),
 * Rock-Paper-Scissors (simultaneous) and Ludo (dice) need a trusted dealer, so they stay hosted.
 */
export const PHONE_GAMES = [
  "chess",
  "checkers",
  "ayo",
  "connect-four",
  "ultimate-tic-tac-toe",
  "dots-and-boxes",
  "reversi",
] as const satisfies readonly GameId[];
export type PhoneGameId = (typeof PHONE_GAMES)[number];
export const isPhoneGame = (id: string): id is PhoneGameId =>
  (PHONE_GAMES as readonly string[]).includes(id);

/** A new phone's channel can receive about 50 CKB, so bounties stay below that. */
export const PHONE_BOUNTY_MAX = 40n * 100_000_000n;

const HexId = z.string().regex(/^[0-9a-f]{64}$/);
const Hex32 = z.string().regex(/^0x[0-9a-f]{64}$/);

export const PresenceSchema = z.object({
  type: z.literal("presence"),
  name: z.string().trim().min(1).max(24),
  /** Games this player is up for. */
  games: z.array(GameIdSchema).max(10),
  /** The player's Fiber node, once it runs. Free games need none. */
  node: z
    .string()
    .regex(/^[0-9a-f]{66}$/)
    .nullable(),
  /** Their node can take a bounty up to this much (shannons); "0" means free games only. */
  canReceive: ShannonsSchema,
});
export type Presence = z.infer<typeof PresenceSchema>;

export const ChallengeSchema = z.object({
  type: z.literal("challenge"),
  v: z.literal(1),
  game: GameIdSchema.refine(isPhoneGame, "Not a phone-mode game"),
  clock: TimeControlSchema,
  /** Shannons; "0" is free play. */
  amount: ShannonsSchema.refine((a) => BigInt(a) <= PHONE_BOUNTY_MAX, "Bounty too large"),
  challengerSeat: z.union([z.literal(0), z.literal(1)]),
  /** The referee both players agree to, by URL. */
  referee: z.url(),
  name: z.string().trim().min(1).max(24),
});
export type Challenge = z.infer<typeof ChallengeSchema>;

export const GameEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("accept"), name: z.string().trim().min(1).max(24) }),
  z.object({ type: z.literal("decline") }),
  /** The opponent's hold invoice for the referee's payment hash. */
  z.object({ type: z.literal("invoice"), invoice: z.string().min(10), paymentHash: Hex32 }),
  /** The opponent's node is holding the challenger's payment: clocks start now. */
  z.object({ type: z.literal("locked") }),
  z.object({
    type: z.literal("move"),
    ply: z.number().int().nonnegative(),
    /** The previous move's event id, or the game id for the first move: a hash chain. */
    prev: HexId,
    move: z.unknown(),
  }),
  z.object({ type: z.literal("resign") }),
  z.object({ type: z.literal("draw_offer"), ply: z.number().int().nonnegative() }),
  z.object({ type: z.literal("draw_accept"), offer: HexId }),
  /** After the end: what happened to the money (informational; the referee doesn't need it). */
  z.object({
    type: z.literal("result"),
    payment: z.enum(["settled", "cancelled", "none"]),
    preimage: Hex32.optional(),
  }),
]);
export type GameEvent = z.infer<typeof GameEventSchema>;

/** The game an event belongs to: its first `e` tag. */
export const gameIdOf = (event: Event): string | undefined =>
  event.tags.find((t) => t[0] === "e")?.[1];

/** The challenged player's pubkey: the challenge's first `p` tag. */
export const recipientOf = (event: Event): string | undefined =>
  event.tags.find((t) => t[0] === "p")?.[1];

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export function parseChallenge(event: Event): Challenge | null {
  if (event.kind !== GAME_KIND) return null;
  const parsed = ChallengeSchema.safeParse(parseJson(event.content));
  return parsed.success && recipientOf(event) ? parsed.data : null;
}

export function parseGameEvent(event: Event): GameEvent | null {
  if (event.kind !== GAME_KIND) return null;
  const parsed = GameEventSchema.safeParse(parseJson(event.content));
  return parsed.success ? parsed.data : null;
}

export function parsePresence(event: Event): Presence | null {
  if (event.kind !== PRESENCE_KIND) return null;
  const parsed = PresenceSchema.safeParse(parseJson(event.content));
  return parsed.success ? parsed.data : null;
}
