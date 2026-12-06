import { GAME_MODULES } from "@beatme/games";
import { describe, expect, it } from "vitest";

import { describeServer } from "./index.js";

describe("@beatme/server", () => {
  it("loads every registered game", () => {
    expect(describeServer()).toBe(`BeatMe server (games: ${Object.keys(GAME_MODULES).join(", ")})`);
  });
});
