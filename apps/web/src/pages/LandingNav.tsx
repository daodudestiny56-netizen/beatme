/**
 * The landing page's floating nav pill: the mark, the section links, the language menu and Open
 * app. From lg up the section links sit inline; below that they move into a menu panel, so the
 * pill fits from a 320px phone up in every language, however long its labels run.
 */
import { useEffect, useId, useRef, useState } from "react";
import { Link } from "wouter";

import { APP_PATH } from "../app-path.js";
import { useMessages } from "../i18n/I18n.js";
import { LanguageMenu } from "../i18n/LanguagePicker.js";
import { Beam } from "../ui/Button.js";
import { LogoMark } from "../ui/Logo.js";

const SECTIONS = ["how", "games", "fair", "faq"] as const;

function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      aria-hidden
    >
      <path d={open ? "M6 6l12 12" : "M4 8h16"} />
      <path d={open ? "M18 6L6 18" : "M4 16h16"} />
    </svg>
  );
}

export function LandingNav() {
  const m = useMessages();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const panelId = useId();

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 24);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  // The panel closes on Escape, on a tap outside the nav, and when the screen grows to lg, where
  // the links are inline again.
  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => {
      if (!header.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    const wide = window.matchMedia("(min-width: 1024px)");
    const grow = () => wide.matches && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", escape);
    wide.addEventListener("change", grow);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", escape);
      wide.removeEventListener("change", grow);
    };
  }, [open]);

  const solid = scrolled || open;

  return (
    <header
      ref={header}
      className="pointer-events-none fixed inset-x-0 top-0 z-40 flex flex-col items-center px-3 pt-[calc(env(safe-area-inset-top)+12px)] sm:px-4 sm:pt-[calc(env(safe-area-inset-top)+16px)]"
    >
      <nav
        aria-label={m.landing.nav.label}
        className={`group pointer-events-auto flex max-w-full items-center gap-0.5 rounded-full border p-1.5 backdrop-blur-xl transition-all duration-500 ease-out-expo sm:gap-1 lg:hover:gap-3 lg:hover:px-3 ${solid ? "border-white/[0.12] bg-ink-900/90 shadow-[0_20px_50px_-20px_rgb(0_0_0/0.9)]" : "border-white/[0.08] bg-ink-900/70"}`}
      >
        <Link
          href="/"
          aria-label={m.landing.nav.home}
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ink-50 transition-transform duration-500 ease-out-expo group-hover:-rotate-12"
        >
          <LogoMark size={24} />
        </Link>

        {/* The name shows on phones, where the section links are in the menu; it gives way on
            the narrowest screens so the controls always fit. */}
        <span className="shrink-0 px-2 font-display text-[15px] font-medium whitespace-nowrap text-ink-50 max-[399px]:hidden lg:hidden">
          BeatMe
        </span>

        <div className="hidden items-center lg:flex">
          {SECTIONS.map((id) => (
            <a
              key={id}
              href={`#${id}`}
              className="inline-flex h-10 items-center rounded-full px-3.5 text-[14px] font-medium whitespace-nowrap text-ink-200 transition-all duration-500 ease-out-expo group-hover:px-5 hover:text-ink-50"
            >
              {m.landing.nav.links[id]}
            </a>
          ))}
        </div>

        <LanguageMenu className="shrink-0" />

        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={open ? m.landing.nav.closeMenu : m.landing.nav.menu}
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-ink-200 transition hover:bg-white/[0.06] hover:text-ink-50 lg:hidden"
        >
          <MenuIcon open={open} />
        </button>

        <Link
          href={APP_PATH}
          className="btn-light relative isolate ml-0.5 inline-flex h-10 shrink-0 items-center rounded-full bg-ink-50 px-4 text-[14px] font-semibold whitespace-nowrap text-ink-950 transition-all duration-500 ease-out-expo hover:bg-white sm:ml-1 sm:px-5 lg:group-hover:px-7"
        >
          {m.landing.nav.openApp}
          <Beam />
        </Link>
      </nav>

      {open && (
        <div
          id={panelId}
          className="animate-rise pointer-events-auto mt-2 w-full max-w-md overflow-hidden rounded-3xl border border-white/[0.1] bg-ink-900/95 p-2 shadow-[0_30px_70px_-25px_rgb(0_0_0/0.95)] backdrop-blur-xl lg:hidden"
        >
          <ul>
            {SECTIONS.map((id) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  onClick={() => setOpen(false)}
                  className="flex min-h-12 items-center justify-between gap-4 rounded-2xl px-4 py-3 text-[16px] font-medium text-ink-100 transition hover:bg-white/[0.05] hover:text-ink-50"
                >
                  {m.landing.nav.links[id]}
                  <svg
                    viewBox="0 0 24 24"
                    className="size-4 shrink-0 text-ink-500"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden
                  >
                    <path d="M9 6l6 6-6 6" />
                  </svg>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </header>
  );
}
