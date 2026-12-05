import { z } from "zod";

/** Database ids are opaque strings. */
export const IdSchema = z.string().min(1).max(64);
export type Id = z.infer<typeof IdSchema>;

/** Timestamps travel as ISO 8601 strings in UTC. */
export const TimestampSchema = z.iso.datetime();
export type Timestamp = z.infer<typeof TimestampSchema>;

/** A CKB address such as ckt1... (testnet) or ckb1... (mainnet). Checked properly on the server. */
export const CkbAddressSchema = z.string().regex(/^ck[bt]1[02-9ac-hj-np-z]{40,}$/, {
  message: "must be a CKB address",
});
export type CkbAddress = z.infer<typeof CkbAddressSchema>;

/** A player's seat in a game. Seat 0 moves first. */
export const SeatSchema = z.union([z.literal(0), z.literal(1)]);
export type Seat = z.infer<typeof SeatSchema>;

export const otherSeat = (seat: Seat): Seat => (seat === 0 ? 1 : 0);
