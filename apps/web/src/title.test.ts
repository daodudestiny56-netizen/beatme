import { describe, expect, it } from "vitest";

import { pageTitle } from "./title.js";

describe("pageTitle", () => {
  it("is the app name on the home screen", () => {
    expect(pageTitle()).toBe("BeatMe");
  });

  it("puts the screen name first", () => {
    expect(pageTitle("Wallet")).toBe("Wallet · BeatMe");
  });
});
