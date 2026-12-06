import { useCallback, useEffect, useState } from "react";

/**
 * How the app can be installed on this device:
 * - installed: already running as an installed app
 * - prompt: the browser offered an install prompt (Chrome, Edge, Samsung on Android and desktop)
 * - ios: Safari on iPhone/iPad, where installing is Share > Add to Home Screen
 * - manual: install is possible from the browser menu, or not at all
 */
export type InstallMode = "installed" | "prompt" | "ios" | "manual";

export interface DeviceSignals {
  standalone: boolean;
  promptAvailable: boolean;
  userAgent: string;
  maxTouchPoints: number;
}

export function installMode({
  standalone,
  promptAvailable,
  userAgent,
  maxTouchPoints,
}: DeviceSignals): InstallMode {
  if (standalone) return "installed";
  if (promptAvailable) return "prompt";
  // iPadOS reports itself as a Mac, but has a touch screen.
  const ios =
    /iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes("Macintosh") && maxTouchPoints > 1);
  return ios ? "ios" : "manual";
}

/** Chrome's install prompt event, which TypeScript's DOM types do not include. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

// The event fires once, early, possibly before React renders: catch it at module load.
let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferred = event as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    notify();
  });
}

const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

export function useInstall() {
  const read = () =>
    installMode({
      standalone: isStandalone(),
      promptAvailable: deferred !== null,
      userAgent: navigator.userAgent,
      maxTouchPoints: navigator.maxTouchPoints,
    });
  const [mode, setMode] = useState<InstallMode>(read);

  useEffect(() => {
    const update = () => setMode(read());
    listeners.add(update);
    return () => void listeners.delete(update);
  }, []);

  /** Shows the browser's install prompt. Returns true if the user installed. */
  const install = useCallback(async () => {
    if (!deferred) return false;
    const event = deferred;
    await event.prompt();
    const { outcome } = await event.userChoice;
    if (outcome === "accepted") deferred = null;
    notify();
    return outcome === "accepted";
  }, []);

  return { mode, install };
}
