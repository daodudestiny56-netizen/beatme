import { z } from "zod";

/** 1 CKB = 100,000,000 shannons (8 decimal places). */
export const SHANNONS_PER_CKB = 100_000_000n;
const CKB_DECIMALS = 8;

/**
 * An amount in shannons, sent over the wire as a decimal string because JSON
 * has no bigint and CKB amounts can exceed Number.MAX_SAFE_INTEGER.
 */
export const ShannonsSchema = z
  .string()
  .regex(/^(0|[1-9]\d*)$/, "must be a whole number of shannons with no leading zeros");
export type Shannons = z.infer<typeof ShannonsSchema>;

/** Parses a user-entered CKB amount such as "10" or "0.5" into shannons. */
export function ckbToShannons(ckb: string): bigint {
  const match = /^(\d+)(?:\.(\d{1,8}))?$/.exec(ckb.trim());
  if (!match) {
    throw new RangeError(`Invalid CKB amount: "${ckb}"`);
  }
  const whole = BigInt(match[1] ?? "0");
  const fraction = BigInt((match[2] ?? "").padEnd(CKB_DECIMALS, "0"));
  return whole * SHANNONS_PER_CKB + fraction;
}

/** Formats shannons as a CKB amount without trailing zeros: 1050000000n -> "10.5". */
export function formatCkb(shannons: bigint | Shannons): string {
  const value = typeof shannons === "bigint" ? shannons : BigInt(shannons);
  if (value < 0n) {
    throw new RangeError("Amounts cannot be negative");
  }
  const whole = value / SHANNONS_PER_CKB;
  const fraction = (value % SHANNONS_PER_CKB).toString().padStart(CKB_DECIMALS, "0");
  const trimmed = fraction.replace(/0+$/, "");
  return trimmed ? `${whole}.${trimmed}` : whole.toString();
}
