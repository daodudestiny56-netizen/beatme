import { z } from "zod";

export const ERROR_CODES = [
  "unauthorized",
  "forbidden",
  "not_found",
  "validation",
  "conflict",
  "rate_limited",
  "age_not_confirmed",
  "wallet_unavailable",
  "insufficient_balance",
  "bounty_unavailable",
  "bounty_too_large",
  "too_many_open_bounties",
  "too_many_reports",
  "lock_failed",
  "fiber_unavailable",
  "internal",
] as const;
export const ErrorCodeSchema = z.enum(ERROR_CODES);
export type ErrorCode = z.infer<typeof ErrorCodeSchema>;

/** Body of every non-2xx REST response. `message` is safe to show to the user. */
export const ApiErrorSchema = z.object({
  error: z.object({
    code: ErrorCodeSchema,
    message: z.string(),
  }),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;
