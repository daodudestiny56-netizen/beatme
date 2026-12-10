import { z } from "zod";

import { BountyStatusSchema } from "./bounty.js";
import { IdSchema, SeatSchema } from "./common.js";
import { ErrorCodeSchema } from "./errors.js";
import { ClockStateSchema, GameSnapshotSchema } from "./game.js";
import { ShannonsSchema } from "./money.js";
import { GameOutcomeSchema } from "./outcome.js";

/** WebSocket path. The session cookie authenticates the connection. */
export const WS_PATH = "/ws";

// ---------------------------------------------------------------------------
// Client -> server
// ---------------------------------------------------------------------------

export const ClientMessageSchema = z.discriminatedUnion("type", [
  /** Subscribe to a game. The server answers with `state`. */
  z.object({ type: z.literal("join"), gameId: IdSchema }),
  z.object({
    type: z.literal("move"),
    gameId: IdSchema,
    /** Client-chosen id, echoed back in `move_rejected` so the UI can undo that move. */
    moveId: z.string().min(1).max(64),
    /** Game-specific move, checked by the game module on the server. */
    move: z.unknown(),
  }),
  z.object({ type: z.literal("resign"), gameId: IdSchema }),
  z.object({ type: z.literal("offer_draw"), gameId: IdSchema }),
  z.object({ type: z.literal("respond_draw"), gameId: IdSchema, accept: z.boolean() }),
  /** Report the opponent for review. The game carries on and pays out on its real result. */
  z.object({ type: z.literal("report"), gameId: IdSchema }),
]);

/** How many reports one player may file in 24 hours, against report spam. */
export const REPORTS_PER_DAY = 2;
export type ClientMessage = z.infer<typeof ClientMessageSchema>;

// ---------------------------------------------------------------------------
// Server -> client
// ---------------------------------------------------------------------------

export const ServerMessageSchema = z.discriminatedUnion("type", [
  /** Full game state for this player. Sent on join and after every move. */
  z.object({ type: z.literal("state"), game: GameSnapshotSchema }),
  z.object({
    type: z.literal("move_rejected"),
    gameId: IdSchema,
    moveId: z.string(),
    reason: z.string(),
  }),
  /** Clock resync, sent every few seconds and on reconnect. */
  z.object({ type: z.literal("clock"), gameId: IdSchema, clock: ClockStateSchema }),
  z.object({ type: z.literal("draw_offered"), gameId: IdSchema, by: SeatSchema }),
  z.object({ type: z.literal("draw_declined"), gameId: IdSchema, by: SeatSchema }),
  z.object({
    type: z.literal("opponent_connection"),
    gameId: IdSchema,
    connected: z.boolean(),
    /** When the opponent forfeits if they do not return (epoch ms). Null when connected. */
    forfeitAt: z.number().int().nullable(),
  }),
  z.object({ type: z.literal("result"), gameId: IdSchema, outcome: GameOutcomeSchema }),
  /** The bounty moved on Fiber: locked, paid or released. */
  z.object({
    type: z.literal("payment_update"),
    bountyId: IdSchema,
    status: BountyStatusSchema,
    amount: ShannonsSchema,
  }),
  z.object({ type: z.literal("error"), code: ErrorCodeSchema, message: z.string() }),
  /** Your report was recorded; the game continues. */
  z.object({ type: z.literal("report_received"), gameId: IdSchema }),
]);
export type ServerMessage = z.infer<typeof ServerMessageSchema>;

/** How long a disconnected player has to return before they forfeit. */
export const DISCONNECT_GRACE_MS = 60_000;

/**
 * No game runs longer than this. Clock increments mean a game has no natural limit, but a paid
 * bounty's hold invoice must outlive the game, so at this point the game ends as a draw.
 */
export const MAX_GAME_MS = 2 * 60 * 60_000;
