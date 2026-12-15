import { useState } from "react";
import { Link } from "wouter";

import { Button } from "../ui/Button.js";
import { Avatar } from "../ui/kit.js";
import { useMessages } from "../i18n/I18n.js";
import { equipCosmetic, useCosmetics } from "./cosmetics.js";
import {
  DEMO_SHOP_ITEMS,
  purchaseDemoItem,
  readDemoShop,
  saveDemoShop,
  type DemoShopItemId,
} from "./demo-shop.js";

export function ShopPage() {
  const m = useMessages();
  const t = m.phone.shop;
  const cosmetics = useCosmetics();
  const [initial] = useState(readDemoShop);
  const [shop, setShop] = useState(initial.state);
  const [message, setMessage] = useState<string | null>(initial.warning ? t.storageWarning : null);

  const isOwned = (itemId: DemoShopItemId) => shop.ownedItemIds.includes(itemId);
  const isEquipped = (item: (typeof DEMO_SHOP_ITEMS)[number]) =>
    item.type === "board-theme"
      ? cosmetics.connectFourTheme === item.theme
      : cosmetics.avatarFrame === item.theme;

  const buy = (itemId: DemoShopItemId) => {
    setMessage(null);
    const result = purchaseDemoItem(shop, itemId);
    if (!result.ok) {
      setMessage(result.reason === "owned" ? t.alreadyOwned : t.notEnoughCredits);
      return;
    }
    if (!saveDemoShop(result.state)) {
      setMessage(t.storageWarning);
      return;
    }
    setShop(result.state);
    setMessage(t.purchaseComplete);
  };

  const equip = (itemId: DemoShopItemId) => {
    if (!isOwned(itemId)) return;
    if (itemId === "board-ocean") equipCosmetic({ connectFourTheme: "ocean" });
    else if (itemId === "board-sunset") equipCosmetic({ connectFourTheme: "sunset" });
    else equipCosmetic({ avatarFrame: "gold" });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link href="/games" className="text-sm text-ink-400 hover:text-ink-50">
          ← {t.back}
        </Link>
        <span className="rounded-full border border-amber-300/20 bg-amber-300/[0.06] px-2.5 py-1 text-xs font-semibold text-amber-100">
          {t.demoOnly}
        </span>
      </div>

      <section>
        <h1 className="font-display text-3xl font-semibold text-ink-50">{t.title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-300">{t.intro}</p>
        <p className="mt-3 rounded-lg border border-amber-300/20 bg-amber-300/[0.06] p-3 text-sm leading-relaxed text-amber-100">
          {t.disclaimer}
        </p>
        <p className="mt-3 rounded-lg bg-ink-850 p-3 text-sm font-semibold text-ink-100">
          {t.balance(shop.credits)}
        </p>
        {(cosmetics.connectFourTheme !== "default" || cosmetics.avatarFrame !== "default") && (
          <Button
            variant="secondary"
            className="mt-3"
            onClick={() => equipCosmetic({ connectFourTheme: "default", avatarFrame: "default" })}
          >
            {t.restoreDefault}
          </Button>
        )}
      </section>

      {message && (
        <p
          role="status"
          className="rounded-lg border border-white/10 bg-ink-850 p-3 text-sm text-ink-200"
        >
          {message}
        </p>
      )}

      <ul className="space-y-3">
        {DEMO_SHOP_ITEMS.map((item) => {
          const owned = isOwned(item.id);
          const equipped = isEquipped(item);
          const itemText = t.items[item.id];
          return (
            <li key={item.id} className="surface rounded-xl p-4">
              <div className="flex items-center gap-3">
                {item.type === "avatar-frame" ? (
                  <Avatar name={t.previewName} id="demo-shop-preview" size={44} frame="gold" />
                ) : (
                  <span
                    className={`flex size-11 shrink-0 items-center justify-center rounded-lg text-2xl ${item.theme === "ocean" ? "bg-[#12345b]" : "bg-[#7c2d12]"}`}
                    aria-hidden
                  >
                    ●
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <h2 className="font-semibold text-ink-50">{itemText.name}</h2>
                  <p className="mt-1 text-sm text-ink-400">{itemText.description}</p>
                </div>
                <span className="shrink-0 text-sm font-semibold tabular-nums text-ink-100">
                  {t.credits(item.credits)}
                </span>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {owned ? (
                  <Button
                    variant={equipped ? "secondary" : "primary"}
                    disabled={equipped}
                    onClick={() => equip(item.id)}
                  >
                    {equipped ? t.equipped : t.equip}
                  </Button>
                ) : (
                  <Button onClick={() => buy(item.id)}>{t.unlock(item.credits)}</Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
