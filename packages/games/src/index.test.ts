import { GAME_IDS, GAME_LIST } from "@beatme/shared";
import { describe, expect, it } from "vitest";

import { GAME_MODULES, getGameModule } from "./index.js";

describe("game registry", () => {
  it("has a module for every game in the catalog", () => {
    expect(Object.keys(GAME_MODULES).sort()).toEqual([...GAME_IDS].sort());
    expect(GAME_LIST).toHaveLength(10);
  });

  it("registers each module under its own id", () => {
    for (const id of GAME_IDS) {
      expect(getGameModule(id).id).toBe(id);
    }
  });
});
