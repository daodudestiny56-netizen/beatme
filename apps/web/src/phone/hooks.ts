/** React views of phone mode's three stores: the node, Nostr, and the games runner. */
import { useSyncExternalStore } from "react";

import { gamesStore, myGames, type PhoneGame } from "./games.js";
import { nodeStore, type NodeSnapshot } from "./node.js";
import { nostrStore, type NostrSnapshot } from "./nostr.js";

export const useNode = (): NodeSnapshot => useSyncExternalStore(nodeStore.subscribe, nodeStore.get);

export const useNostr = (): NostrSnapshot =>
  useSyncExternalStore(nostrStore.subscribe, nostrStore.get);

/** Every game this phone is in, re-replayed each second so clocks and timeouts stay live. */
export function usePhoneGames(): PhoneGame[] {
  useSyncExternalStore(gamesStore.subscribe, gamesStore.get);
  return myGames();
}

/** Shannons to a short CKB figure: "12.5". */
export const ckb = (shannons: bigint | string): string => {
  const value = typeof shannons === "bigint" ? shannons : BigInt(shannons);
  const whole = value / 100_000_000n;
  const frac = (value % 100_000_000n) / 1_000_000n;
  return frac === 0n
    ? whole.toString()
    : `${whole}.${frac.toString().padStart(2, "0").replace(/0$/, "")}`;
};
