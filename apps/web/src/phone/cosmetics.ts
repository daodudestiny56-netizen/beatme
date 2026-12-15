import { useSyncExternalStore } from "react";

export type ConnectFourTheme = "default" | "ocean" | "sunset";
export type AvatarFrame = "default" | "gold";
export interface EquippedCosmetics {
  connectFourTheme: ConnectFourTheme;
  avatarFrame: AvatarFrame;
}

const KEY = "beatme.phone.cosmetics";
const DEFAULTS: EquippedCosmetics = { connectFourTheme: "default", avatarFrame: "default" };
const listeners = new Set<() => void>();

function readCosmetics(): EquippedCosmetics {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (saved && typeof saved === "object") {
      const value = saved as Partial<EquippedCosmetics>;
      return {
        connectFourTheme:
          value.connectFourTheme === "ocean" || value.connectFourTheme === "sunset"
            ? value.connectFourTheme
            : "default",
        avatarFrame: value.avatarFrame === "gold" ? "gold" : "default",
      };
    }
  } catch {
    // Keep cosmetics at their defaults if local storage is unavailable or malformed.
  }
  return DEFAULTS;
}

let snapshot = readCosmetics();

export const cosmeticsStore = {
  get: () => snapshot,
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};

export function equipCosmetic(patch: Partial<EquippedCosmetics>) {
  snapshot = { ...snapshot, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(snapshot));
  } catch {
    // The equipped cosmetic still applies for this visit.
  }
  for (const listener of listeners) listener();
}

export const useCosmetics = (): EquippedCosmetics =>
  useSyncExternalStore(cosmeticsStore.subscribe, cosmeticsStore.get);
