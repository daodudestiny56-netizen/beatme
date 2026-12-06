import { z } from "zod";

import { CkbAddressSchema, IdSchema, TimestampSchema } from "./common.js";
import { ShannonsSchema } from "./money.js";

/** What other players can see about a user. */
export const PublicUserSchema = z.object({
  id: IdSchema,
  displayName: z.string().min(1).max(32),
  /** CKB address from JoyID (or another CCC wallet). Payouts and withdrawals go here. */
  address: CkbAddressSchema,
});
export type PublicUser = z.infer<typeof PublicUserSchema>;

/**
 * The signed-in user's hosted Fiber wallet. `waitlisted` means every demo wallet node is taken.
 */
export const WalletAssignmentSchema = z.enum(["assigned", "waitlisted"]);
export type WalletAssignment = z.infer<typeof WalletAssignmentSchema>;

export const MeSchema = PublicUserSchema.extend({
  createdAt: TimestampSchema,
  wallet: WalletAssignmentSchema,
  /** The user ticked the 18+ box. Required before creating or accepting a bounty. */
  ageConfirmed: z.boolean(),
  /** The largest bounty this account may post today; it grows with account age. */
  bountyCap: ShannonsSchema,
});
export type Me = z.infer<typeof MeSchema>;
