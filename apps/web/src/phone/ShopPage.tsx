import type { ShopItem, ShopPurchase } from "@beatme/shared";
import { useCallback, useEffect, useState } from "react";
import { Link } from "wouter";

import { Button } from "../ui/Button.js";
import { Avatar, ErrorNote, Spinner } from "../ui/kit.js";
import { useMessages } from "../i18n/I18n.js";
import { equipCosmetic, useCosmetics } from "./cosmetics.js";
import { useNode } from "./hooks.js";
import { payInvoice } from "./node.js";
import { myPubkey, signStoreAuth } from "./nostr.js";
import { SHOP_API_BASE, shopApi } from "./shop-api.js";

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const authEvent = (action: string, values: Record<string, string> = {}) =>
  signStoreAuth({
    domain: "beatme-store",
    action,
    nonce: crypto.randomUUID(),
    ...values,
  });

export function ShopPage() {
  const m = useMessages();
  const t = m.phone.shop;
  const node = useNode();
  const cosmetics = useCosmetics();
  const [items, setItems] = useState<ShopItem[]>([]);
  const [owned, setOwned] = useState<string[]>([]);
  const [purchases, setPurchases] = useState<ShopPurchase[]>([]);
  const [loading, setLoading] = useState(Boolean(SHOP_API_BASE));
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState<unknown>(null);

  const loadShop = useCallback(async () => {
    if (!SHOP_API_BASE) return;
    try {
      const [catalog, library] = await Promise.all([
        shopApi("shopCatalog"),
        shopApi("shopLibrary", {
          body: { event: authEvent("library") },
        }),
      ]);
      setItems(catalog.items);
      setOwned(library.ownedItemIds);
      setPurchases(library.purchases);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadShop().catch(setError);
  }, [loadShop]);

  const updatePurchase = (purchase: ShopPurchase) => {
    setPurchases((current) => [purchase, ...current.filter((item) => item.id !== purchase.id)]);
  };

  const checkPurchase = async (purchase: ShopPurchase, waitForSettlement: boolean) => {
    let latest = purchase;
    const attempts = waitForSettlement ? 15 : 1;
    for (let attempt = 0; attempt < attempts; attempt++) {
      const result = await shopApi("confirmShopPurchase", {
        params: { id: purchase.id },
        body: { event: authEvent("confirm", { purchaseId: purchase.id }) },
      });
      latest = result.purchase;
      updatePurchase(latest);
      if (latest.status !== "pending" || attempt === attempts - 1) break;
      await delay(2_000);
    }
    if (latest.status === "paid") {
      setNotice(t.paymentComplete);
      await loadShop();
    } else if (latest.status === "expired") {
      setNotice(t.invoiceExpired);
      await loadShop();
    } else if (waitForSettlement) {
      setNotice(t.paymentPending);
    }
    return latest;
  };

  const payPending = async (purchase: ShopPurchase) => {
    if (!purchase.invoice || node.step !== "ready") {
      setError(new Error(t.nodeRequired));
      return;
    }
    setBusy(purchase.id);
    setError(null);
    setNotice("");
    try {
      const current = await checkPurchase(purchase, false);
      if (current.status !== "pending") return;
      let paymentError: unknown = null;
      try {
        const paymentHash = await payInvoice(current.invoice!);
        if (
          current.paymentHash &&
          paymentHash.toLowerCase() !== current.paymentHash.toLowerCase()
        ) {
          paymentError = new Error(t.paymentHashMismatch);
        }
      } catch (error) {
        paymentError = error;
      }
      const confirmed = await checkPurchase(current, true);
      if (confirmed.status !== "paid" && paymentError) setError(paymentError);
    } catch (error) {
      setError(error);
    } finally {
      setBusy(null);
    }
  };

  const buy = async (item: ShopItem) => {
    setBusy(item.id);
    setError(null);
    setNotice("");
    try {
      const result = await shopApi("createShopPurchase", {
        body: {
          itemId: item.id,
          event: authEvent("purchase", { itemId: item.id }),
        },
      });
      updatePurchase(result.purchase);
      if (result.reused) {
        setNotice(t.existingPurchase);
        return;
      }
      await payPending(result.purchase);
    } catch (error) {
      setError(error);
    } finally {
      setBusy(null);
    }
  };

  const isOwned = (item: ShopItem) => owned.includes(item.id);
  const pendingFor = (item: ShopItem) =>
    purchases.find((purchase) => purchase.itemId === item.id && purchase.status === "pending");
  const isEquipped = (item: ShopItem) =>
    item.type === "board-theme"
      ? cosmetics.connectFourTheme === item.theme
      : cosmetics.avatarFrame === item.theme;
  const equip = (item: ShopItem) => {
    if (!isOwned(item)) return;
    if (item.id === "board-ocean") equipCosmetic({ connectFourTheme: "ocean" });
    else if (item.id === "board-sunset") equipCosmetic({ connectFourTheme: "sunset" });
    else equipCosmetic({ avatarFrame: "gold" });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link href="/games" className="text-sm text-ink-400 hover:text-ink-50">
          ← {t.back}
        </Link>
        <span className="rounded-full border border-amber-300/20 bg-amber-300/[0.06] px-2.5 py-1 text-xs font-semibold text-amber-100">
          {t.testnetOnly}
        </span>
      </div>

      <section>
        <h1 className="font-display text-3xl font-semibold text-ink-50">{t.title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-300">{t.intro}</p>
        <p className="mt-3 rounded-lg border border-amber-300/20 bg-amber-300/[0.06] p-3 text-sm leading-relaxed text-amber-100">
          {t.disclaimer}
        </p>
        <p className="mt-2 text-xs leading-relaxed text-ink-400">
          {t.identityNote} · {myPubkey.slice(0, 8)}…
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

      {!SHOP_API_BASE && <ErrorNote error={new Error(t.notConfigured)} />}
      {node.step !== "ready" && SHOP_API_BASE && (
        <div className="surface rounded-lg p-4">
          <p className="text-sm text-ink-200">{t.nodeRequired}</p>
          <Link href="/node" className="mt-3 inline-block text-sm font-semibold text-mint">
            {t.setUpNode} →
          </Link>
        </div>
      )}
      {notice && (
        <p
          className="rounded-lg border border-mint/20 bg-mint/[0.06] p-3 text-sm text-mint"
          role="status"
        >
          {notice}
        </p>
      )}
      <ErrorNote error={error} />

      {loading ? (
        <Spinner className="size-6 text-ink-400" />
      ) : (
        <ul className="space-y-3">
          {items.map((item) => {
            const ownedItem = isOwned(item);
            const pending = pendingFor(item);
            return (
              <li key={item.id} className="surface rounded-xl p-4">
                <div className="flex items-center gap-3">
                  {item.type === "avatar-frame" ? (
                    <Avatar name="You" id={myPubkey} size={44} frame="gold" />
                  ) : (
                    <span
                      className={`flex size-11 shrink-0 items-center justify-center rounded-lg text-2xl ${item.theme === "ocean" ? "bg-[#12345b]" : "bg-[#7c2d12]"}`}
                      aria-hidden
                    >
                      ●
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <h2 className="font-semibold text-ink-50">{item.name}</h2>
                    <p className="mt-1 text-sm text-ink-400">{item.description}</p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold tabular-nums text-ink-100">
                    {Number(item.amount) / 100_000_000} CKB
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {ownedItem ? (
                    <Button
                      variant={isEquipped(item) ? "secondary" : "primary"}
                      disabled={isEquipped(item)}
                      onClick={() => equip(item)}
                    >
                      {isEquipped(item) ? t.equipped : t.equip}
                    </Button>
                  ) : pending ? (
                    <>
                      <Button
                        disabled={busy !== null || node.step !== "ready"}
                        onClick={() => void payPending(pending)}
                      >
                        {busy === pending.id ? <Spinner /> : t.payPending}
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={busy !== null}
                        onClick={() => {
                          setBusy(pending.id);
                          void checkPurchase(pending, false)
                            .catch(setError)
                            .finally(() => setBusy(null));
                        }}
                      >
                        {t.checkPayment}
                      </Button>
                    </>
                  ) : (
                    <Button
                      disabled={!SHOP_API_BASE || busy !== null || node.step !== "ready"}
                      onClick={() => void buy(item)}
                    >
                      {busy === item.id ? <Spinner /> : t.buy}
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
