export const INITIAL_DEMO_CREDITS = 100;

export const DEMO_SHOP_ITEMS = [
  { id: "board-ocean", type: "board-theme", theme: "ocean", credits: 40 },
  { id: "board-sunset", type: "board-theme", theme: "sunset", credits: 40 },
  { id: "avatar-frame-gold", type: "avatar-frame", theme: "gold", credits: 20 },
] as const;

export type DemoShopItemId = (typeof DEMO_SHOP_ITEMS)[number]["id"];

export interface DemoShopState {
  credits: number;
  ownedItemIds: DemoShopItemId[];
}

export interface DemoShopRead {
  state: DemoShopState;
  warning: boolean;
}

type DemoShopStorage = Pick<Storage, "getItem" | "setItem">;

const STORAGE_KEY = "beatme.phone.demo-shop.v1";
const EMPTY_SHOP: DemoShopState = {
  credits: INITIAL_DEMO_CREDITS,
  ownedItemIds: [],
};
const ITEM_IDS = new Set<string>(DEMO_SHOP_ITEMS.map(({ id }) => id));

function isDemoShopState(value: unknown): value is DemoShopState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<DemoShopState>;
  return (
    typeof state.credits === "number" &&
    Number.isInteger(state.credits) &&
    state.credits >= 0 &&
    Array.isArray(state.ownedItemIds) &&
    state.ownedItemIds.every((id) => typeof id === "string" && ITEM_IDS.has(id)) &&
    new Set(state.ownedItemIds).size === state.ownedItemIds.length
  );
}

export function readDemoShop(storage?: DemoShopStorage): DemoShopRead {
  try {
    const raw = (storage ?? window.localStorage).getItem(STORAGE_KEY);
    if (raw === null) return { state: { ...EMPTY_SHOP, ownedItemIds: [] }, warning: false };
    const value: unknown = JSON.parse(raw);
    if (!isDemoShopState(value)) throw new Error("Saved demo shop has an unsupported format");
    return { state: value, warning: false };
  } catch {
    return { state: { ...EMPTY_SHOP, ownedItemIds: [] }, warning: true };
  }
}

export function saveDemoShop(state: DemoShopState, storage?: DemoShopStorage): boolean {
  try {
    (storage ?? window.localStorage).setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export type DemoPurchaseResult =
  { ok: true; state: DemoShopState } | { ok: false; reason: "owned" | "insufficient-credits" };

export function purchaseDemoItem(state: DemoShopState, itemId: DemoShopItemId): DemoPurchaseResult {
  if (state.ownedItemIds.includes(itemId)) return { ok: false, reason: "owned" };
  const item = DEMO_SHOP_ITEMS.find(({ id }) => id === itemId)!;
  if (state.credits < item.credits) return { ok: false, reason: "insufficient-credits" };
  return {
    ok: true,
    state: {
      credits: state.credits - item.credits,
      ownedItemIds: [...state.ownedItemIds, itemId],
    },
  };
}
