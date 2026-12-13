/**
 * Phone mode, at /play: no BeatMe server. The player's own Fiber node, players near them over
 * Nostr, and phone-to-phone games with bounties locked in Fiber hold invoices.
 */
import { PHONE_GAMES } from "@beatme/p2p";
import { Suspense, lazy, useEffect, type ReactNode } from "react";
import { Link, Route, Switch, useLocation } from "wouter";

import { useMessages } from "../i18n/I18n.js";
import { pageTitle } from "../title.js";
import { Spinner } from "../ui/kit.js";
import { LogoMark } from "../ui/Logo.js";
import { INBOUND_MIN } from "./config.js";
import { isIncoming, startRunner } from "./games.js";
import { ckb, useNode, usePhoneGames } from "./hooks.js";
import { NearbyTab } from "./NearbyTab.js";
import { NodeTab } from "./NodeTab.js";
import { PhoneGamesTab } from "./PhoneGamesTab.js";
import { nodeStore, startNode } from "./node.js";
import { setAnnounce, startNostr } from "./nostr.js";

const PhoneGamePage = lazy(() =>
  import("./PhoneGamePage.js").then((m) => ({ default: m.PhoneGamePage })),
);

const NODE_KEYS = "beatme.phone.node";

function Title({ name, children }: { name: string; children: ReactNode }) {
  useEffect(() => {
    document.title = pageTitle(name);
  }, [name]);
  return children;
}

type Tab = "nearby" | "games" | "node";

function TabIcon({ tab }: { tab: Tab }) {
  const common = {
    viewBox: "0 0 24 24",
    className: "size-6",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    "aria-hidden": true,
  } as const;
  if (tab === "nearby") {
    return (
      <svg {...common}>
        <circle cx="12" cy="11" r="2.5" />
        <path d="M12 21s-6.5-5.6-6.5-10.2a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z" />
      </svg>
    );
  }
  if (tab === "games") {
    return (
      <svg {...common}>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M13 3 5 13.5h6L10 21l8-10.5h-6L13 3z" />
    </svg>
  );
}

function PhoneLayout({ children }: { children: ReactNode }) {
  const m = useMessages();
  const [location] = useLocation();
  const node = useNode();
  const games = usePhoneGames();
  const incoming = games.filter((g) => isIncoming(g)).length;
  const tabs: { href: string; label: string; tab: Tab; badge?: number }[] = [
    { href: "/", label: m.phone.tabs.nearby, tab: "nearby" },
    { href: "/games", label: m.phone.tabs.games, tab: "games", badge: incoming },
    { href: "/node", label: m.phone.tabs.node, tab: "node" },
  ];

  return (
    <div className="min-h-dvh pb-[calc(4.5rem+env(safe-area-inset-bottom))]">
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-ink-950/80 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between gap-3 px-5">
          <a href="/" className="flex min-w-0 items-center gap-2" aria-label="BeatMe">
            <LogoMark size={26} />
            <span className="font-display text-lg font-bold text-ink-50">BeatMe</span>
            <span className="hidden rounded-full border border-mint/25 bg-mint/[0.06] px-2 py-0.5 text-[11px] font-semibold text-mint min-[380px]:inline">
              {m.phone.badge}
            </span>
          </a>
          <Link
            href="/node"
            className="flex shrink-0 items-center gap-2 rounded-md border border-white/10 bg-white/[0.03] px-3 py-1.5 text-sm font-semibold text-ink-50 hover:border-white/25"
          >
            <span
              className={`size-2 rounded-full ${node.step === "ready" ? "bg-mint" : node.phase === "running" ? "bg-amber-300" : "bg-ink-500"}`}
              aria-hidden
            />
            {node.channel?.ready ? (
              <span className="tabular-nums">
                {ckb(node.channel.local)} <span className="text-[0.8em] opacity-70">CKB</span>
              </span>
            ) : (
              <span className="text-ink-300">{m.phone.tabs.node}</span>
            )}
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-5 py-6">{children}</main>

      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.08] bg-ink-950/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
        aria-label={m.shell.tabs.label}
      >
        <div className="mx-auto grid h-[4.5rem] max-w-2xl grid-cols-3">
          {tabs.map(({ href, label, tab, badge }) => {
            const active =
              href === "/"
                ? location === "/"
                : location.startsWith(href) || (tab === "games" && location.startsWith("/g/"));
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`relative flex flex-col items-center justify-center gap-1 text-xs font-semibold transition ${active ? "text-mint" : "text-ink-400 hover:text-ink-100"}`}
              >
                <TabIcon tab={tab} />
                {label}
                {badge ? (
                  <span className="absolute top-2 left-[calc(50%+6px)] min-w-5 rounded-full bg-mint px-1.5 text-[11px] leading-5 font-bold text-ink-950">
                    {badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

/** Keeps the phone's presence current: its node and how much it can receive. */
function useAnnounce() {
  const node = useNode();
  useEffect(() => {
    const canReceive =
      node.step === "ready" && node.channel ? node.channel.remote - INBOUND_MIN / 2n : 0n;
    setAnnounce({
      games: [...PHONE_GAMES],
      node: node.pubkey,
      canReceive: (canReceive > 0n ? canReceive : 0n).toString(),
    });
  }, [node.pubkey, node.step, node.channel?.remote]);
}

export function PhoneApp() {
  const m = useMessages();
  useEffect(() => {
    startNostr();
    startRunner();
    // A phone that set up its node before starts it again straight away.
    let hasNode = false;
    try {
      hasNode = localStorage.getItem(NODE_KEYS) !== null;
    } catch {
      // no storage: the player starts it by hand
    }
    if (hasNode && nodeStore.get().phase === "off") void startNode();
  }, []);
  useAnnounce();

  return (
    <PhoneLayout>
      <Switch>
        <Route path="/">
          <Title name={m.phone.titles.nearby}>
            <NearbyTab />
          </Title>
        </Route>
        <Route path="/games">
          <Title name={m.phone.titles.games}>
            <PhoneGamesTab />
          </Title>
        </Route>
        <Route path="/node">
          <Title name={m.phone.titles.node}>
            <NodeTab />
          </Title>
        </Route>
        <Route path="/g/:id">
          {(params) => (
            <Title name={m.phone.titles.game}>
              <Suspense fallback={<Spinner className="size-6 text-ink-400" />}>
                <PhoneGamePage id={params.id} />
              </Suspense>
            </Title>
          )}
        </Route>
        <Route>
          <p className="text-ink-400">{m.shell.pageMissing}</p>
        </Route>
      </Switch>
    </PhoneLayout>
  );
}
