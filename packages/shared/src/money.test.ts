import { describe, expect, it } from "vitest";

import { ShannonsSchema, ckbToShannons, formatCkb } from "./money.js";

describe("ckbToShannons", () => {
  it.each([
    ["10", 1_000_000_000n],
    ["0.5", 50_000_000n],
    ["0.00000001", 1n],
    [" 1.25 ", 125_000_000n],
    ["0", 0n],
  ])("parses %s", (input, expected) => {
    expect(ckbToShannons(input)).toBe(expected);
  });

  it.each(["", "-1", "1.123456789", "1e3", "abc", "1,000", "."])("rejects %s", (input) => {
    expect(() => ckbToShannons(input)).toThrow(RangeError);
  });
});

describe("formatCkb", () => {
  it.each([
    [1_000_000_000n, "10"],
    [1_050_000_000n, "10.5"],
    [1n, "0.00000001"],
    [0n, "0"],
    ["125000000", "1.25"],
  ] as const)("formats %s as %s", (input, expected) => {
    expect(formatCkb(input)).toBe(expected);
  });

  it("round-trips with ckbToShannons", () => {
    for (const ckb of ["1", "999.99999999", "0.1", "1000"]) {
      expect(formatCkb(ckbToShannons(ckb))).toBe(ckb);
    }
  });

  it("rejects negative amounts", () => {
    expect(() => formatCkb(-1n)).toThrow(RangeError);
  });

  it("handles amounts beyond Number.MAX_SAFE_INTEGER", () => {
    expect(formatCkb(10n ** 20n)).toBe("1000000000000");
  });
});

describe("ShannonsSchema", () => {
  it.each(["0", "1", "100000000"])("accepts %s", (value) => {
    expect(ShannonsSchema.safeParse(value).success).toBe(true);
  });

  it.each(["", "01", "-1", "1.5", "1e8", " 1"])("rejects %s", (value) => {
    expect(ShannonsSchema.safeParse(value).success).toBe(false);
  });
});
