import { GAME_LIST } from "@beatme/shared/catalog";
import { Suspense, lazy, useEffect, useState, type CSSProperties } from "react";
import { Link } from "wouter";

import { useMessages } from "../i18n/I18n.js";
import { LanguageMenu } from "../i18n/LanguagePicker.js";
import { clockLabel } from "../i18n/format.js";
import { InstallButton } from "../pwa/InstallButton.js";
import { BoardBoundary, BoardPlaceholder } from "./hero-chess/BoardPlaceholder.js";
import { Badge } from "../ui/Badge.js";
import { Beam, ButtonLink } from "../ui/Button.js";
import { Logo, LogoMark } from "../ui/Logo.js";

/**
 * English's hero line, "Get paid in seconds.", is 20 characters and sets the full size. Longer
 * translations shrink, with a little margin because their letters can run wider than English.
 */
const heroFit = (line: string) => Math.min(1, 18.5 / [...line.normalize("NFC")].length).toFixed(3);

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

// The 3D board brings three.js with it, so it loads after the page has painted.
const HeroChess = lazy(() => import("./hero-chess/HeroChess.js"));

/** The hero's chessboard: plays itself, and anyone can take over a side. */
function HeroBoard() {
  const reduced = usePrefersReducedMotion();
  return (
    <figure>
      {/* If the 3D code fails to load or crashes, the 2D board stands in. */}
      <BoardBoundary>
        <Suspense
          fallback={
            <div className="relative aspect-square">
              <BoardPlaceholder pieces={false} />
            </div>
          }
        >
          <HeroChess reducedMotion={reduced} />
        </Suspense>
      </BoardBoundary>
    </figure>
  );
}

/** Section links, by section id. Labels come from `m.landing.nav.links`. */
const NAV = ["how", "games", "fair", "faq"] as const;

/**
 * A floating pill: the mark in a white circle, the section links and a white call to action.
 * It stretches wider on hover, and turns a little more solid once the page scrolls.
 */
function Nav() {
  const m = useMessages();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 24);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-center px-4 pt-[calc(env(safe-area-inset-top)+16px)]">
      <nav
        aria-label={m.landing.nav.label}
        className={`group pointer-events-auto flex items-center gap-1 rounded-full border p-1.5 backdrop-blur-xl transition-all duration-500 ease-out-expo hover:gap-3 hover:px-3 ${scrolled ? "border-white/[0.12] bg-ink-900/90 shadow-[0_20px_50px_-20px_rgb(0_0_0/0.9)]" : "border-white/[0.08] bg-ink-900/70"}`}
      >
        <Link
          href="/"
          aria-label={m.landing.nav.home}
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ink-50 transition-transform duration-500 ease-out-expo group-hover:-rotate-12"
        >
          <LogoMark size={24} />
        </Link>
        <div className="hidden items-center sm:flex">
          {NAV.map((id) => (
            <a
              key={id}
              href={`#${id}`}
              className="inline-flex h-10 items-center rounded-full px-3.5 text-[14px] font-medium text-ink-200 transition-all duration-500 ease-out-expo group-hover:px-5 hover:text-ink-50"
            >
              {m.landing.nav.links[id]}
            </a>
          ))}
        </div>
        {/* The word gives way below 380px so the language menu and Open app still fit. */}
        <span className="px-2 font-display text-[15px] font-medium text-ink-50 max-[379px]:hidden sm:hidden">
          BeatMe
        </span>
        <LanguageMenu />
        <Link
          href="/app"
          className="btn-light relative isolate ml-1 inline-flex h-10 items-center rounded-full bg-ink-50 px-5 text-[14px] font-semibold text-ink-950 transition-all duration-500 ease-out-expo group-hover:px-7 hover:bg-white"
        >
          {m.landing.nav.openApp}
          <Beam />
        </Link>
      </nav>
    </header>
  );
}

function Hero() {
  const m = useMessages();
  return (
    <section className="page-glow relative overflow-hidden">
      <div className="grid-lines absolute inset-0 opacity-60" aria-hidden />
      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pt-32 pb-20 md:grid-cols-[1.15fr_1fr] md:gap-16 md:pt-40 md:pb-28">
        <div className="animate-rise">
          {/* Always two lines. "Get paid in seconds." is 8.76 times the font size wide, so the
              size follows the column: the full width on phones, the left column from md up. */}
          {/* Sized for English's "Get paid in seconds."; a longer translation shrinks to fit. */}
          <h1
            className="text-[calc(clamp(1.9rem,9.6vw,4rem)*var(--fit))] whitespace-nowrap md:text-[calc(clamp(2.2rem,4.8vw,4.2rem)*var(--fit))]"
            style={{ "--fit": heroFit(m.landing.hero.titleBottom) } as CSSProperties}
          >
            <span className="text-fade">{m.landing.hero.titleTop}</span>
            <br />
            <span className="text-mint">{m.landing.hero.titleBottom}</span>
          </h1>
          <p className="mt-6 max-w-[33rem] text-lg leading-relaxed font-[380] text-ink-300">
            {m.landing.hero.lead}
          </p>
          <div className="mt-9 flex flex-wrap items-start gap-3">
            <InstallButton />
            <ButtonLink href="/app" variant="secondary" size="lg">
              {m.landing.hero.playInBrowser}
            </ButtonLink>
          </div>
          <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-white/[0.06] pt-6 text-[13px] text-ink-400">
            <span className="flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-mint" aria-hidden />
              {m.landing.hero.builtOnCkb}
            </span>
            <span>{m.landing.hero.paidOverFiber}</span>
            <span>{m.landing.hero.testnetFree}</span>
          </div>
        </div>
        <div className="animate-rise mx-auto w-full max-w-sm [animation-delay:120ms] md:max-w-none">
          <HeroBoard />
        </div>
      </div>
    </section>
  );
}

function SectionHeading({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="max-w-2xl">
      <p className="eyebrow text-mint">{eyebrow}</p>
      <h2 className="text-fade mt-4 text-4xl md:text-[3.4rem]">{title}</h2>
      {children && (
        <p className="mt-5 text-lg leading-relaxed font-[380] text-ink-300">{children}</p>
      )}
    </div>
  );
}

function HowItWorks() {
  const m = useMessages();
  return (
    <section id="how" className="mx-auto max-w-6xl scroll-mt-28 px-5 py-24 md:py-32">
      <SectionHeading eyebrow={m.landing.how.eyebrow} title={m.landing.how.title}>
        {m.landing.how.lead}
      </SectionHeading>
      <ol className="mt-14 grid gap-3 md:grid-cols-3">
        {m.landing.how.steps.map((step, i) => (
          <li key={i} className="surface surface-lift p-7">
            <span className="inline-flex size-8 items-center justify-center rounded-full border border-mint/20 text-sm font-semibold text-mint/85">
              {i + 1}
            </span>
            <h3 className="mt-6 text-2xl text-ink-50">{step.title}</h3>
            <p className="mt-3 leading-relaxed text-ink-300">{step.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Games() {
  const m = useMessages();
  return (
    <section id="games" className="scroll-mt-28 border-t border-white/[0.06] bg-ink-900">
      <div className="mx-auto max-w-6xl px-5 py-24 md:py-32">
        <SectionHeading eyebrow={m.landing.games.eyebrow} title={m.landing.games.title}>
          {m.landing.games.lead}
        </SectionHeading>
        <ul className="mt-14 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {GAME_LIST.map((game) => (
            <li key={game.id} className="surface surface-lift flex flex-col p-6">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold tracking-[0.12em] text-ink-500 uppercase">
                  {m.landing.games.tier[game.tier]}
                </span>
                {game.bountyAllowed ? (
                  <Badge tone="mint">{m.landing.games.bounty}</Badge>
                ) : (
                  <Badge>{m.common.freePlay}</Badge>
                )}
              </div>
              <h3 className="mt-5 text-xl text-ink-50">{m.common.games[game.id].name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-400">
                {m.common.games[game.id].tagline}
              </p>
              <p className="mt-auto pt-5 font-mono text-xs text-ink-500">
                {clockLabel(m, game.clock)}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function FairPlay() {
  const m = useMessages();
  return (
    <section id="fair" className="mx-auto max-w-6xl scroll-mt-28 px-5 py-24 md:py-32">
      <SectionHeading eyebrow={m.landing.fair.eyebrow} title={m.landing.fair.title} />
      <div className="mt-14 grid gap-3 sm:grid-cols-2">
        {m.landing.fair.principles.map((p, i) => (
          <div key={i} className="surface surface-lift p-7">
            <h3 className="text-xl text-ink-50">{p.title}</h3>
            <p className="mt-3 leading-relaxed text-ink-300">{p.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function InstallSection() {
  const m = useMessages();
  return (
    <section className="relative overflow-hidden border-t border-white/[0.06]">
      <div
        className="absolute -bottom-48 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-mint/10 blur-[120px]"
        aria-hidden
      />
      <div className="relative mx-auto max-w-3xl px-5 py-28 text-center md:py-36">
        <p className="eyebrow text-mint">{m.landing.install.eyebrow}</p>
        <h2 className="text-fade mt-4 text-4xl md:text-[4rem]">{m.landing.install.title}</h2>
        <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed font-[380] text-ink-300">
          {m.landing.install.lead}
        </p>
        <div className="mt-10 flex justify-center">
          <InstallButton />
        </div>
      </div>
    </section>
  );
}

function Faq() {
  const m = useMessages();
  return (
    <section id="faq" className="scroll-mt-28 border-t border-white/[0.06]">
      <div className="mx-auto grid max-w-6xl gap-12 px-5 py-24 md:grid-cols-[1fr_1.4fr] md:py-32">
        <SectionHeading eyebrow={m.landing.faq.eyebrow} title={m.landing.faq.title} />
        <div className="divide-y divide-white/[0.07] border-y border-white/[0.07]">
          {m.landing.faq.items.map((item, i) => (
            <details key={i} className="group/faq py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-lg font-medium text-ink-50 [&::-webkit-details-marker]:hidden">
                {item.q}
                <span
                  className="flex size-8 shrink-0 items-center justify-center rounded-full border border-white/15 text-ink-300 transition group-open/faq:rotate-45 group-open/faq:border-mint group-open/faq:text-mint"
                  aria-hidden
                >
                  +
                </span>
              </summary>
              <p className="mt-3 max-w-xl leading-relaxed text-ink-300">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/** The footer's link columns: [label key, address]. Labels come from `m.landing.footer`. */
const FOOTER = [
  {
    id: "product",
    links: [
      ["openApp", "/app"],
      ["how", "#how"],
      ["games", "#games"],
      ["fair", "#fair"],
    ],
  },
  {
    id: "learn",
    links: [
      ["fiber", "https://www.fiber.world"],
      ["nervos", "https://www.nervos.org"],
      ["joyid", "https://joy.id"],
    ],
  },
  {
    id: "project",
    links: [
      ["source", "https://github.com/daodudestiny56-netizen/beatme"],
      ["explorer", "https://testnet.explorer.nervos.org"],
    ],
  },
] as const;

function Footer() {
  const m = useMessages();
  return (
    <footer className="border-t border-white/[0.06] pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid max-w-6xl gap-12 px-5 pt-16 pb-12 sm:grid-cols-3 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="sm:col-span-3 md:col-span-1">
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-ink-400">
            {m.landing.footer.tagline}
          </p>
        </div>
        {FOOTER.map((column) => (
          <div key={column.id}>
            <p className="eyebrow text-ink-500">{m.landing.footer[column.id].title}</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              {column.links.map(([key, href]) => (
                <li key={key}>
                  <a
                    href={href}
                    className="text-ink-300 transition hover:text-ink-50"
                    {...(href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}
                  >
                    {(m.landing.footer[column.id] as Record<string, string>)[key]}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mx-auto flex max-w-6xl flex-col gap-2 border-t border-white/[0.06] px-5 py-6 text-xs text-ink-500 sm:flex-row sm:justify-between">
        <p>{m.landing.footer.copyright}</p>
        <p>{m.landing.footer.hackathon}</p>
      </div>
    </footer>
  );
}

export function Landing() {
  return (
    <>
      <Nav />
      <main>
        <Hero />
        <HowItWorks />
        <Games />
        <FairPlay />
        <Faq />
        <InstallSection />
      </main>
      <Footer />
    </>
  );
}
