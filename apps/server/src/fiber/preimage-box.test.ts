import { describe, expect, it } from "vitest";

import { newHold } from "./preimage.js";
import { PreimageBox } from "./preimage-box.js";

const box = new PreimageBox("11".repeat(32));

describe("PreimageBox", () => {
  it("round-trips a preimage and never stores it in the clear", () => {
    const { preimage } = newHold();
    const sealed = box.seal(preimage);
    expect(sealed).toMatch(/^v1:/);
    expect(sealed).not.toContain(preimage.slice(2));
    expect(box.open(sealed)).toBe(preimage);
  });

  it("uses a fresh IV every time", () => {
    const { preimage } = newHold();
    expect(box.seal(preimage)).not.toBe(box.seal(preimage));
  });

  it("refuses a tampered value", () => {
    const sealed = box.seal(newHold().preimage);
    const flipped = sealed.slice(0, -2) + (sealed.endsWith("A") ? "B" : "A") + sealed.slice(-1);
    expect(() => box.open(flipped)).toThrow();
  });

  it("refuses a truncated value or authentication tag", () => {
    const sealed = box.seal(newHold().preimage);
    const raw = Buffer.from(sealed.slice(3), "base64url");
    const short = (n: number) => `v1:${raw.subarray(0, n).toString("base64url")}`;
    expect(() => box.open(short(20))).toThrow(); // shorter than IV + tag
    // Same IV and ciphertext but only 4 tag bytes: must not be accepted as a short tag.
    const cut = Buffer.concat([raw.subarray(0, 16), raw.subarray(28)]).toString("base64url");
    expect(() => box.open(`v1:${cut}`)).toThrow();
  });

  it("refuses a value sealed with another key", () => {
    const other = new PreimageBox("22".repeat(32));
    expect(() => box.open(other.seal(newHold().preimage))).toThrow();
  });

  it("rejects a key of the wrong length", () => {
    expect(() => new PreimageBox("ab")).toThrow("32 bytes");
  });
});
