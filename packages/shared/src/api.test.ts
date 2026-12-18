import { describe, expect, it } from "vitest";

import { API_ROUTES, CreateBountyRequestSchema, apiPath } from "./api.js";

describe("CreateBountyRequestSchema", () => {
  const valid = { gameId: "chess", amount: "1000000000", mode: "friend" } as const;

  it("accepts a 10 CKB chess bounty", () => {
    expect(CreateBountyRequestSchema.safeParse(valid).success).toBe(true);
  });

  it("accepts free play on any game", () => {
    expect(CreateBountyRequestSchema.safeParse({ ...valid, amount: "0" }).success).toBe(true);
    expect(
      CreateBountyRequestSchema.safeParse({ ...valid, gameId: "ludo", amount: "0" }).success,
    ).toBe(true);
  });

  it("rejects a bounty on Ludo", () => {
    const result = CreateBountyRequestSchema.safeParse({ ...valid, gameId: "ludo" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("Ludo is free play only");
  });

  it.each([
    ["below 1 CKB", "99999999"],
    ["above 1,000 CKB", "100000000001"],
  ])("rejects a bounty %s", (_, amount) => {
    expect(CreateBountyRequestSchema.safeParse({ ...valid, amount }).success).toBe(false);
  });

  it("rejects unknown games and modes", () => {
    expect(CreateBountyRequestSchema.safeParse({ ...valid, gameId: "poker" }).success).toBe(false);
    expect(CreateBountyRequestSchema.safeParse({ ...valid, mode: "public" }).success).toBe(false);
  });
});

describe("apiPath", () => {
  it("fills and encodes path parameters", () => {
    expect(apiPath(API_ROUTES.acceptBounty.path, { id: "b 1" })).toBe("/bounties/b%201/accept");
  });

  it("leaves paths without parameters alone", () => {
    expect(apiPath(API_ROUTES.wallet.path)).toBe("/wallet");
  });

  it("throws on a missing parameter", () => {
    expect(() => apiPath(API_ROUTES.getBounty.path)).toThrow('Missing path parameter "id"');
  });
});

describe("API_ROUTES", () => {
  it("has no duplicate method and path pairs", () => {
    const keys = Object.values(API_ROUTES).map((r) => `${r.method} ${r.path}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("requires a session for every write except sign-in", () => {
    const publicWrites = Object.entries(API_ROUTES)
      .filter(([, r]) => r.method === "POST" && !r.auth)
      .map(([name]) => name);
    expect(publicWrites.sort()).toEqual([
      "authChallenge",
      "authJoyId",
      "confirmShopPurchase",
      "createShopPurchase",
      "phoneFaucetClaim",
      "shopLibrary",
    ]);
  });
});
