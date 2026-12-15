import { describe, expect, it } from "vitest";

import {
  INITIAL_DEMO_CREDITS,
  purchaseDemoItem,
  readDemoShop,
  saveDemoShop,
  type DemoShopState,
} from "./demo-shop.js";

describe("local demo shop", () => {
  it("uses fictional starting credits and persists a cosmetic unlock locally", () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    };
    const initial = readDemoShop(storage);
    expect(initial.state.credits).toBe(INITIAL_DEMO_CREDITS);

    const purchase = purchaseDemoItem(initial.state, "board-ocean");
    expect(purchase.ok).toBe(true);
    if (!purchase.ok) return;

    expect(purchase.state.credits).toBe(INITIAL_DEMO_CREDITS - 40);
    expect(saveDemoShop(purchase.state, storage)).toBe(true);
    expect(readDemoShop(storage)).toEqual({ state: purchase.state, warning: false });
  });

  it("rejects duplicate and unaffordable purchases without mutating state", () => {
    const state: DemoShopState = { credits: 0, ownedItemIds: ["board-ocean"] };
    expect(purchaseDemoItem(state, "board-ocean")).toEqual({
      ok: false,
      reason: "owned",
    });
    expect(purchaseDemoItem(state, "board-sunset")).toEqual({
      ok: false,
      reason: "insufficient-credits",
    });
    expect(state).toEqual({ credits: 0, ownedItemIds: ["board-ocean"] });
  });

  it("reports corrupt or unavailable local storage instead of silently claiming progress", () => {
    expect(
      readDemoShop({
        getItem: () => "{",
        setItem: () => undefined,
      }).warning,
    ).toBe(true);
    expect(
      saveDemoShop(
        { credits: 100, ownedItemIds: [] },
        {
          getItem: () => null,
          setItem: () => {
            throw new Error("storage unavailable");
          },
        },
      ),
    ).toBe(false);
  });
});
