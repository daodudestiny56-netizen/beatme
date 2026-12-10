import { describe, expect, it } from "vitest";

import { en } from "../i18n/en/index.js";
import { outcomeDetail } from "./outcome-detail.js";

describe("outcomeDetail", () => {
  it("translates a fixed detail", () => {
    expect(outcomeDetail(en, "checkmate")).toBe("checkmate");
    expect(outcomeDetail(en, "40 moves each without a capture or a man moving")).toBe(
      "40 moves each without a capture or a man moving",
    );
  });

  it("translates details with numbers", () => {
    expect(outcomeDetail(en, "12 discs to 8")).toBe("12 discs to 8");
    expect(outcomeDetail(en, "5 boxes each")).toBe("5 boxes each");
    expect(outcomeDetail(en, "15 rounds, 3-2")).toBe("15 rounds, 3-2");
    expect(outcomeDetail(en, "3-1")).toBe("3-1");

    const custom = {
      ...en,
      play: {
        ...en.play,
        outcomeCounts: { ...en.play.outcomeCounts, discsTo: (a: number, b: number) => `${a}:${b}` },
      },
    };
    expect(outcomeDetail(custom, "12 discs to 8")).toBe("12:8");
  });

  it("falls back to the English detail when unknown", () => {
    expect(outcomeDetail(en, "a brand new ending")).toBe("a brand new ending");
    expect(outcomeDetail(en, "constructor")).toBe("constructor");
  });
});
