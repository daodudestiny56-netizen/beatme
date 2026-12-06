/**
 * Encrypts bounty preimages at rest with AES-256-GCM. Whoever holds a preimage can settle the
 * bounty to the opponent, so a database dump alone must not reveal them.
 * Format: "v1:" + base64url(iv | tag | ciphertext).
 */
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const VERSION = "v1";

export class PreimageBox {
  private readonly key: Buffer;

  /** `keyHex`: 32 random bytes as 64 hex characters (PREIMAGE_KEY). */
  constructor(keyHex: string) {
    this.key = Buffer.from(keyHex, "hex");
    if (this.key.length !== 32)
      throw new Error("PREIMAGE_KEY must be 32 bytes (64 hex characters)");
  }

  seal(preimage: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.key, iv);
    const ciphertext = Buffer.concat([cipher.update(preimage, "utf8"), cipher.final()]);
    return `${VERSION}:${Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString("base64url")}`;
  }

  /** Throws if the value was tampered with or sealed with a different key. */
  open(sealed: string): string {
    const [version, payload] = sealed.split(":");
    if (version !== VERSION || !payload) throw new Error("Unknown preimage format");
    const raw = Buffer.from(payload, "base64url");
    if (raw.length < 12 + 16) throw new Error("Preimage payload is too short");
    // A full 16-byte tag only: a truncated tag would be easier to forge.
    const decipher = createDecipheriv("aes-256-gcm", this.key, raw.subarray(0, 12), {
      authTagLength: 16,
    });
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
  }
}
