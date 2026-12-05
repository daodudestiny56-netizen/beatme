import { describe, expect, it } from "vitest";

import { GAMES_PACKAGE } from "./index.js";

describe("@beatme/games", () => {
  it("resolves @beatme/engine from source", () => {
    expect(GAMES_PACKAGE).toBe("BeatMe engine games");
  });
});
