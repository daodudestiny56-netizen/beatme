import { describe, expect, it } from "vitest";

import { installMode } from "./install.js";

const ANDROID =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36";
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1";
const IPAD =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15";
const FIREFOX = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0";

const base = { standalone: false, promptAvailable: false, maxTouchPoints: 0 };

describe("installMode", () => {
  it("knows when it is already running as an installed app", () => {
    expect(installMode({ ...base, standalone: true, userAgent: IPHONE, maxTouchPoints: 5 })).toBe(
      "installed",
    );
  });

  it("uses the browser prompt when one is offered", () => {
    expect(installMode({ ...base, promptAvailable: true, userAgent: ANDROID })).toBe("prompt");
  });

  it("shows Add to Home Screen steps on iPhone", () => {
    expect(installMode({ ...base, userAgent: IPHONE, maxTouchPoints: 5 })).toBe("ios");
  });

  it("spots an iPad that reports itself as a Mac", () => {
    expect(installMode({ ...base, userAgent: IPAD, maxTouchPoints: 5 })).toBe("ios");
    expect(installMode({ ...base, userAgent: IPAD, maxTouchPoints: 0 })).toBe("manual");
  });

  it("falls back to the browser menu elsewhere", () => {
    expect(installMode({ ...base, userAgent: FIREFOX })).toBe("manual");
  });
});
