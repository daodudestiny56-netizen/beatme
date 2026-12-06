import type { ReactNode } from "react";
import { Link, useLocation } from "wouter";

import { useWallet } from "../api/queries.js";
import { Amount } from "../ui/kit.js";
import { LogoMark } from "../ui/Logo.js";

function TabIcon({ tab }: { tab: "games" | "wallet" }) {
  return tab === "games" ? (
    <svg
      viewBox="0 0 24 24"
      className="size-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden
    >
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" fill="currentColor" />
    </svg>
  ) : (
    <svg
      viewBox="0 0 24 24"
      className="size-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden
    >
      <rect x="3" y="6" width="18" height="14" rx="2" />
      <path d="M3 10h18M16 15h2" />
      <path d="M6 6V5a2 2 0 0 1 2-2h8" />
    </svg>
  );
}

/** Header with the balance, the page, and the Games / Wallet tab bar. */
export function AppLayout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const wallet = useWallet();
  const tabs = [
    { href: "/", label: "Games", tab: "games" as const },
    { href: "/wallet", label: "Wallet", tab: "wallet" as const },
  ];

  return (
    <div className="min-h-dvh pb-[calc(4.5rem+env(safe-area-inset-bottom))]">
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-ink-950/80 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-5">
          <Link href="/" className="flex items-center gap-2" aria-label="Games">
            <LogoMark size={26} />
            <span className="font-display text-lg font-bold text-ink-50">BeatMe</span>
          </Link>
          <Link
            href="/wallet"
            className="rounded-md border border-white/10 bg-white/[0.03] px-3 py-1.5 text-sm font-semibold text-ink-50 hover:border-white/25"
          >
            {wallet.data ? (
              <Amount shannons={wallet.data.wallet.available} />
            ) : (
              <span className="text-ink-400">Wallet</span>
            )}
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-5 py-6">{children}</main>

      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.08] bg-ink-950/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
        aria-label="Tabs"
      >
        <div className="mx-auto grid h-[4.5rem] max-w-2xl grid-cols-2">
          {tabs.map(({ href, label, tab }) => {
            const active = href === "/" ? location === "/" : location.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center justify-center gap-1 text-xs font-semibold transition ${active ? "text-mint" : "text-ink-400 hover:text-ink-100"}`}
              >
                <TabIcon tab={tab} />
                {label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
