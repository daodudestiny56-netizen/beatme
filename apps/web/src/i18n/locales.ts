/** The languages BeatMe speaks, and how the player's choice is remembered on this device. */
export const LANGS = ["en", "yo", "ha", "ig", "pcm"] as const;
export type Lang = (typeof LANGS)[number];

/** Each language's name in that language, so a player can always find their own. */
export const LANG_NAMES: Readonly<Record<Lang, string>> = {
  en: "English",
  yo: "Yorùbá",
  ha: "Hausa",
  ig: "Igbo",
  pcm: "Naijá (Pidgin)",
};

const STORAGE_KEY = "beatme.lang";

export const isLang = (value: unknown): value is Lang =>
  typeof value === "string" && (LANGS as readonly string[]).includes(value);

/** The saved choice, else the first browser language we speak, else English. */
export function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isLang(saved)) return saved;
  } catch {
    // Storage blocked (private mode): fall through to the browser's languages.
  }
  for (const tag of typeof navigator === "undefined" ? [] : navigator.languages) {
    const base = tag.toLowerCase().split("-")[0];
    if (isLang(base)) return base;
  }
  return "en";
}

export function saveLang(lang: Lang): void {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Not saved: the choice still applies until the page is closed.
  }
}
