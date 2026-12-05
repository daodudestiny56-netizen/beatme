import { describe, expect, it } from "vitest";

import { ENGINE_NAME } from "./index.js";

describe("@beatme/engine", () => {
  it("resolves @beatme/shared from source", () => {
    expect(ENGINE_NAME).toBe("BeatMe engine");
  });
});
