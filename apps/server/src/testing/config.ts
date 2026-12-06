import { loadConfig, type Config } from "../config.js";

/** A fixed test-only preimage key. Never used outside tests. */
export const TEST_PREIMAGE_KEY = "00".repeat(31) + "01";

/** A complete test config; pass settings to override. */
export function testConfig(overrides: Record<string, string> = {}): Config {
  return loadConfig({
    NODE_ENV: "test",
    DATABASE_URL: "postgres://unused@localhost/unused",
    PREIMAGE_KEY: TEST_PREIMAGE_KEY,
    SIGN_IN_PER_MINUTE: "1000",
    ...overrides,
  });
}
