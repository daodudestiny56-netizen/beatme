import type { ApiError, ErrorCode } from "@beatme/shared";

const STATUS: Record<ErrorCode, number> = {
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  validation: 400,
  conflict: 409,
  rate_limited: 429,
  age_not_confirmed: 403,
  wallet_unavailable: 503,
  insufficient_balance: 409,
  bounty_unavailable: 409,
  bounty_too_large: 403,
  too_many_open_bounties: 409,
  too_many_reports: 429,
  lock_failed: 502,
  fiber_unavailable: 503,
  internal: 500,
};

/** An error whose message is safe to show the user. Anything else becomes "internal". */
export class AppError extends Error {
  readonly status: number;

  constructor(
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AppError";
    this.status = STATUS[code];
  }
}

export const errorBody = (code: ErrorCode, message: string): ApiError => ({
  error: { code, message },
});
