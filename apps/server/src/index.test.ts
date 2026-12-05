import { describe, expect, it } from "vitest";

import { describeServer } from "./index.js";

describe("@beatme/server", () => {
  it("loads every workspace package", () => {
    expect(describeServer()).toBe("BeatMe server (games: chess, ayo)");
  });
});
