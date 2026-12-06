import { describe, expect, it } from "vitest";

import { ConfigError, loadConfig } from "./config.js";

const DATABASE_URL = "postgres://beatme:pw@127.0.0.1:5433/beatme";
const PREIMAGE_KEY = "ab".repeat(32);

describe("loadConfig", () => {
  it("fills in defaults", () => {
    expect(loadConfig({ DATABASE_URL, PREIMAGE_KEY })).toMatchObject({
      NODE_ENV: "development",
      HOST: "127.0.0.1",
      PORT: 4000,
      WEB_ORIGIN: "http://localhost:5173",
    });
  });

  it("reads numbers from strings", () => {
    expect(loadConfig({ DATABASE_URL, PREIMAGE_KEY, PORT: "8080" }).PORT).toBe(8080);
  });

  it("refuses to start without a database", () => {
    expect(() => loadConfig({})).toThrow(ConfigError);
    expect(() => loadConfig({})).toThrow(/DATABASE_URL/);
  });

  it("lists every problem at once", () => {
    expect(() => loadConfig({ DATABASE_URL: "mysql://x", PORT: "99999" })).toThrow(
      /DATABASE_URL[\s\S]*PORT|PORT[\s\S]*DATABASE_URL/,
    );
  });
});
