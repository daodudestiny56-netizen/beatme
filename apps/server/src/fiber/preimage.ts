import { createHash, randomBytes } from "node:crypto";

export interface Hold {
  /** 32 random bytes, 0x-hex. Whoever knows it can settle the hold invoice. */
  preimage: string;
  /** sha256 of the preimage, 0x-hex. */
  paymentHash: string;
}

export const hashPreimage = (preimage: string): string =>
  `0x${createHash("sha256")
    .update(Buffer.from(preimage.slice(2), "hex"))
    .digest("hex")}`;

/** A new referee secret for one bounty. */
export function newHold(): Hold {
  const preimage = `0x${randomBytes(32).toString("hex")}`;
  return { preimage, paymentHash: hashPreimage(preimage) };
}
