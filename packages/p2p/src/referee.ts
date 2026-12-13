/**
 * The referee's secret per game, without storing anything: preimage = HMAC-SHA256(secret,
 * gameId). The payment hash (sha256 of the preimage) can be handed to anyone; the preimage is
 * released only when a replay proves the opponent won.
 */
const encoder = new TextEncoder();

export const toHex = (bytes: ArrayBuffer | Uint8Array): string =>
  `0x${Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("")}`;

export function fromHex(hex: string): Uint8Array<ArrayBuffer> {
  const clean = hex.replace(/^0x/, "");
  if (!/^(?:[0-9a-f]{2})*$/i.test(clean)) throw new Error("Not hex");
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

export async function sha256Hex(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  return toHex(await crypto.subtle.digest("SHA-256", bytes));
}

export async function refereePreimage(
  secret: Uint8Array<ArrayBuffer>,
  gameId: string,
): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    secret,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return toHex(await crypto.subtle.sign("HMAC", key, encoder.encode(`beatme:game:${gameId}`)));
}

export async function refereePaymentHash(
  secret: Uint8Array<ArrayBuffer>,
  gameId: string,
): Promise<string> {
  return sha256Hex(fromHex(await refereePreimage(secret, gameId)));
}
