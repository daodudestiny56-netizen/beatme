import { GAME_LIST, type GameTier } from "@beatme/shared/catalog";
import { useEffect, useState } from "react";
import { Link } from "wouter";

import { InstallButton } from "../pwa/InstallButton.js";
import { Badge } from "../ui/Badge.js";
import { ButtonLink } from "../ui/Button.js";
import { Logo } from "../ui/Logo.js";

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

/** The 4-second hero loop (about 40 KB). People who ask for less motion see the still frame. */
function HeroLoop() {
  const reduced = usePrefersReducedMotion();
  const media = "absolute inset-0 size-full object-cover";
  return (
    <div className="relative aspect-video overflow-hidden rounded-xl border border-white/10 bg-ink-950 shadow-[0_40px_120px_-40px_rgb(87_0_255/0.45)]">
      {reduced ? (
        <img src="/media/hero-poster.webp" alt="" width={640} height={360} className={media} />
      ) : (
        <video
          className={media}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          poster="/media/hero-poster.webp"
          width={640}
          height={360}
          aria-hidden
        >
          <source src="/media/hero.webm" type="video/webm" />
          <source src="/media/hero.mp4" type="video/mp4" />
        </video>
      )}
      <div className="pointer-events-none absolute inset-0 ring-1 ring-white/5 ring-inset" />
    </div>
  );
}

function Nav() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-ink-950/70 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <nav
        className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5"
        aria-label="Main"
      >
        <Link href="/" aria-label="BeatMe home">
          <Logo />
        </Link>
        <div className="hidden items-center gap-8 text-sm text-ink-300 md:flex">
          <a href="#how" className="transition hover:text-ink-50">
            How it works
          </a>
          <a href="#games" className="transition hover:text-ink-50">
            Games
          </a>
          <a href="#fair" className="transition hover:text-ink-50">
            Fair play
          </a>
        </div>
        <ButtonLink href="/app" variant="secondary" className="h-9 px-4">
          Open app
        </ButtonLink>
      </nav>
    </header>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="grid-lines absolute inset-0" aria-hidden />
      <div
        className="absolute -top-40 left-1/2 h-[480px] w-[780px] -translate-x-1/2 rounded-full bg-iris/20 blur-[120px]"
        aria-hidden
      />
      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pt-14 pb-20 md:grid-cols-[1.05fr_1fr] md:pt-24 md:pb-28">
        <div className="animate-rise">
          <Badge tone="mint" dot>
            Live on Fiber Network testnet
          </Badge>
          <h1 className="mt-6 text-[2.75rem] leading-[1.02] font-bold text-ink-50 sm:text-6xl md:text-[4.25rem]">
            Beat me.
            <br />
            <span className="text-mint">Get paid in seconds.</span>
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-ink-300">
            Put up a CKB bounty and challenge anyone to chess, Ayo and 8 more games. If they win,
            they&apos;re paid over Fiber the moment the game ends. If they don&apos;t, your bounty
            comes straight back. Nobody holds the pot, not even us.
          </p>
          <div className="mt-9 flex flex-wrap items-start gap-3">
            <InstallButton />
            <ButtonLink href="/app" variant="secondary" size="lg">
              Play in the browser
            </ButtonLink>
          </div>
        </div>
        <div className="animate-rise [animation-delay:120ms]">
          <HeroLoop />
        </div>
      </div>
    </section>
  );
}

const PROOF = [
  { value: "0.3 s", label: "From checkmate to paid, measured on testnet" },
  { value: "10", label: "Games: strategy, classics and quick fire" },
  { value: "0 CKB", label: "Held by us. Bounties sit in a Fiber hold invoice" },
];

function Proof() {
  return (
    <section className="border-y border-white/[0.06] bg-ink-900">
      <dl className="mx-auto grid max-w-6xl gap-px overflow-hidden px-5 sm:grid-cols-3">
        {PROOF.map((item) => (
          <div key={item.value} className="py-8 sm:px-6 sm:first:pl-0">
            <dt className="font-display text-4xl font-semibold tracking-tight text-ink-50">
              {item.value}
            </dt>
            <dd className="mt-2 text-sm text-ink-400">{item.label}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const STEPS = [
  {
    title: "Lock a bounty",
    body: "Pick a game and a bounty, then send the link to a friend or post it for anyone. When they accept, your CKB is locked on Fiber before the first move.",
  },
  {
    title: "Play it out",
    body: "Real-time games with server clocks. Every move is checked by the referee, so nobody can cheat their way to a win.",
  },
  {
    title: "Settled in seconds",
    body: "Your opponent wins: the bounty is theirs, paid over Fiber in under a second. You win or draw: the lock is released and it never left your wallet.",
  },
];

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
      <h2 className="mt-4 text-4xl font-semibold text-ink-50 md:text-5xl">{title}</h2>
      {children && <p className="mt-5 text-lg leading-relaxed text-ink-300">{children}</p>}
    </div>
  );
}

function HowItWorks() {
  return (
    <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24">
      <SectionHeading eyebrow="How it works" title="Bounties, not bets.">
        Only the challenger puts CKB on the line. The person who accepts risks nothing, so a
        challenge is a gift to whoever can beat you.
      </SectionHeading>
      <ol className="mt-14 grid gap-4 md:grid-cols-3">
        {STEPS.map((step, i) => (
          <li key={step.title} className="surface relative p-7">
            <span className="font-display text-sm font-semibold text-mint">0{i + 1}</span>
            <h3 className="mt-4 text-2xl font-semibold text-ink-50">{step.title}</h3>
            <p className="mt-3 leading-relaxed text-ink-300">{step.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

const TIER_LABEL: Record<GameTier, string> = {
  headline: "Classic",
  quick: "Quick fire",
  luck: "Luck",
};

function Games() {
  return (
    <section id="games" className="scroll-mt-20 border-t border-white/[0.06] bg-ink-900">
      <div className="mx-auto max-w-6xl px-5 py-24">
        <SectionHeading eyebrow="The games" title="Ten games. Your call.">
          From a five-minute chess blitz to Ayo, the sowing game played across West Africa.
        </SectionHeading>
        <ul className="mt-14 grid gap-px overflow-hidden rounded-lg border border-white/[0.07] bg-white/[0.07] sm:grid-cols-2 lg:grid-cols-5">
          {GAME_LIST.map((game) => (
            <li key={game.id} className="flex flex-col bg-ink-850 p-6 transition hover:bg-ink-800">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold tracking-[0.12em] text-ink-400 uppercase">
                  {TIER_LABEL[game.tier]}
                </span>
                {game.bountyAllowed ? <Badge tone="mint">Bounty</Badge> : <Badge>Free play</Badge>}
              </div>
              <h3 className="mt-5 text-xl font-semibold text-ink-50">{game.name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-400">{game.tagline}</p>
              <p className="mt-auto pt-5 font-mono text-xs text-ink-500">
                {game.clock.initialMs / 60_000 >= 1
                  ? `${game.clock.initialMs / 60_000} min`
                  : `${game.clock.initialMs / 1000} s`}{" "}
                + {game.clock.incrementMs / 1000} s
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const PRINCIPLES = [
  {
    title: "Nobody holds the pot",
    body: "Your bounty is locked in a Fiber hold invoice. The referee only holds the secret that releases it, encrypted. If anything breaks, the lock expires and the CKB comes home.",
  },
  {
    title: "Skill decides",
    body: "Bounties are only allowed on skill games. Ludo is luck, so it is free play only. The server checks every move and runs every clock.",
  },
  {
    title: "Walk away, lose the game",
    body: "Leave for 60 seconds and you forfeit, so nobody can dodge a loss by closing the tab. Neither of you turned up? The game is void and the bounty released.",
  },
  {
    title: "Straight about it",
    body: "BeatMe runs on CKB testnet. Your game wallet is hosted by us, so it is custodial, and it says so. You must be 18 or over to play for a bounty.",
  },
];

function FairPlay() {
  return (
    <section id="fair" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24">
      <SectionHeading eyebrow="Fair by design" title="Built so the money is never in doubt." />
      <div className="mt-14 grid gap-4 sm:grid-cols-2">
        {PRINCIPLES.map((p) => (
          <div key={p.title} className="surface p-7">
            <h3 className="text-xl font-semibold text-ink-50">{p.title}</h3>
            <p className="mt-3 leading-relaxed text-ink-300">{p.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function InstallSection() {
  return (
    <section className="relative overflow-hidden border-t border-white/[0.06]">
      <div
        className="absolute -bottom-48 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-mint/10 blur-[120px]"
        aria-hidden
      />
      <div className="relative mx-auto max-w-3xl px-5 py-28 text-center">
        <p className="eyebrow text-mint">Get the app</p>
        <h2 className="mt-4 text-4xl font-semibold text-ink-50 md:text-6xl">
          Put it on your home screen.
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-ink-300">
          No app store. Install BeatMe straight from your browser: it opens full screen, loads
          instantly and stays under a megabyte.
        </p>
        <div className="mt-10 flex justify-center">
          <InstallButton />
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-white/[0.06] pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 text-sm text-ink-400 sm:flex-row sm:items-center sm:justify-between">
        <Logo />
        <p>Built on CKB and Fiber Network for the Fiber Network Product Hackathon. Testnet only.</p>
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
        <Proof />
        <HowItWorks />
        <Games />
        <FairPlay />
        <InstallSection />
      </main>
      <Footer />
    </>
  );
}
