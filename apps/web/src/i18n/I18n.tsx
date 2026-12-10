/**
 * The player's language. English ships with the page; the others load on demand, so the
 * landing page stays small. `preloadLang` runs before the first render, so a returning Yoruba
 * player never sees an English flash.
 */
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

import { en, type Messages } from "./en/index.js";
import { initialLang, saveLang, type Lang } from "./locales.js";

const LOADERS: Readonly<Record<Exclude<Lang, "en">, () => Promise<Messages>>> = {
  yo: () => import("./locales/yo.js").then((m) => m.yo),
  ha: () => import("./locales/ha.js").then((m) => m.ha),
  ig: () => import("./locales/ig.js").then((m) => m.ig),
  pcm: () => import("./locales/pcm.js").then((m) => m.pcm),
};

const loaded = new Map<Lang, Messages>([["en", en]]);

async function load(lang: Lang): Promise<Messages> {
  const cached = loaded.get(lang);
  if (cached) return cached;
  const messages = await LOADERS[lang as Exclude<Lang, "en">]();
  loaded.set(lang, messages);
  return messages;
}

let startLang: Lang = "en";

/** Loads the starting language before the app renders. Falls back to English if it fails. */
export async function preloadLang(): Promise<void> {
  const lang = initialLang();
  try {
    await load(lang);
    startLang = lang;
  } catch {
    startLang = "en";
  }
}

interface I18nValue {
  lang: Lang;
  /** Every message in the current language. */
  m: Messages;
  setLang: (lang: Lang) => Promise<void>;
}

const I18nContext = createContext<I18nValue>({
  lang: "en",
  m: en,
  // Outside the provider (tests) there is nothing to switch.
  setLang: () => Promise.resolve(),
});

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(startLang);
  const m = loaded.get(lang) ?? en;

  const setLang = useCallback(async (next: Lang) => {
    await load(next);
    saveLang(next);
    setLangState(next);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  return <I18nContext.Provider value={{ lang, m, setLang }}>{children}</I18nContext.Provider>;
}

export const useI18n = (): I18nValue => useContext(I18nContext);

/** Shorthand for the messages alone: `const m = useMessages(); m.wallet.title`. */
export const useMessages = (): Messages => useContext(I18nContext).m;
