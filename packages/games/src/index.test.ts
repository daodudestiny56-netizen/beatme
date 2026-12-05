import { describe, expect, it } from "vitest";

import { GAME_MODULES, getGameModule } from "./index.js";

describe("game registry", () => {
  it("registers each module under its own id", () => {
    for (const [id, module] of Object.entries(GAME_MODULES)) {
      expect(module.id).toBe(id);
    }
  });

  it("finds a registered game and rejects an unbuilt one", () => {
    expect(getGameModule("chess").id).toBe("chess");
    expect(() => getGameModule("battleship")).toThrow('Game "battleship" is not implemented yet');
  });
});
