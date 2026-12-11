/** Language choice: a compact globe menu (landing nav) or a full list (profile settings). */
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import { useI18n } from "./I18n.js";
import { LANGS, LANG_NAMES, type Lang } from "./locales.js";

function Globe({ className = "size-[18px]" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      aria-hidden
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.6 2.5 3.9 5.5 3.9 9s-1.3 6.5-3.9 9c-2.6-2.5-3.9-5.5-3.9-9S9.4 5.5 12 3z" />
    </svg>
  );
}

function Check() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-4 text-mint"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      aria-hidden
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

/** A globe button with the current language's code; opens a menu of all five. */
export function LanguageMenu({ className = "" }: { className?: string }) {
  const { lang, m, setLang } = useI18n();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLUListElement>(null);
  const [shift, setShift] = useState(0);
  const menuId = useId();

  // The menu opens under the globe, aligned to its right edge. On a phone the globe sits mid-pill,
  // so the menu could run off the left edge: nudge it back inside the screen with a 12px margin.
  useLayoutEffect(() => {
    if (!open || !panel.current) return;
    const { left, right } = panel.current.getBoundingClientRect();
    const margin = 12;
    const base = left - shift;
    const width = right - left;
    const min = margin - base;
    const max = window.innerWidth - margin - (base + width);
    setShift(Math.min(Math.max(0, min), max));
    // Measure once per opening; `shift` is read only to undo the previous nudge.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const choose = (next: Lang) => {
    setOpen(false);
    void setLang(next);
  };

  return (
    <div ref={root} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`${m.common.language}: ${LANG_NAMES[lang]}`}
        className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-ink-200 uppercase transition hover:bg-white/[0.06] hover:text-ink-50"
      >
        <Globe />
        {lang}
      </button>
      {open && (
        <ul
          ref={panel}
          id={menuId}
          role="menu"
          style={shift ? { translate: `${shift}px 0` } : undefined}
          className="animate-rise absolute top-[calc(100%+10px)] right-0 z-50 w-52 overflow-hidden rounded-xl border border-white/[0.1] bg-ink-900/95 p-1.5 shadow-[0_24px_60px_-20px_rgb(0_0_0/0.9)] backdrop-blur-xl"
        >
          {LANGS.map((code) => (
            <li key={code} role="none">
              <button
                type="button"
                role="menuitemradio"
                aria-checked={code === lang}
                onClick={() => choose(code)}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm text-ink-100 transition hover:bg-white/[0.06]"
              >
                {LANG_NAMES[code]}
                {code === lang && <Check />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Every language as a radio list, for the settings page. */
export function LanguageList() {
  const { lang, m, setLang } = useI18n();
  const [pending, setPending] = useState<Lang | null>(null);

  const choose = async (next: Lang) => {
    setPending(next);
    try {
      await setLang(next);
    } finally {
      setPending(null);
    }
  };

  return (
    <div role="radiogroup" aria-label={m.common.language} className="space-y-2">
      {LANGS.map((code) => {
        const active = code === lang;
        return (
          <button
            key={code}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={pending !== null}
            onClick={() => void choose(code)}
            className={`surface flex w-full items-center justify-between rounded-lg px-4 py-3.5 text-left transition ${active ? "border-mint/40" : ""}`}
          >
            <span className="font-medium text-ink-50">{LANG_NAMES[code]}</span>
            {active ? (
              <Check />
            ) : pending === code ? (
              <span className="text-xs text-ink-400">…</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
