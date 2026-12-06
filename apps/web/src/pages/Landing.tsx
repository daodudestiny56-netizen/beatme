import { GAME_LIST, type GameTier } from "@beatme/shared/catalog";
import { useEffect, useRef, useState } from "react";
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

type Quality = "hd" | "lite";

interface NetworkInformation {
  saveData?: boolean;
  effectiveType?: string;
}

/**
 * HD unless the browser says data saver is on or the connection is 2G/3G. (Its downlink figure
 * is not used: Chrome reports a placeholder until it has measured something.)
 */
function startingQuality(): Quality {
  const network = (navigator as Navigator & { connection?: NetworkInformation }).connection;
  if (!network) return "hd";
  if (network.saveData) return "lite";
  if (network.effectiveType && network.effectiveType !== "4g") return "lite";
  return "hd";
}

/** If HD has not started playing this soon, the connection is too slow for it. */
const HD_PATIENCE_MS = 3_500;

/**
 * Ayo, chess, draughts and Ludo being played in Nigeria: a 12-second loop. HD (1152x1440) on fast
 * connections, a lite version on slow ones or when HD stalls. Reduced motion shows the poster.
 */
function HeroLoop() {
  const reduced = usePrefersReducedMotion();
  const [quality, setQuality] = useState<Quality>(startingQuality);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const element = video.current;
    if (reduced || quality !== "hd" || !element) return;
    let playing = false;
    const onPlaying = () => {
      playing = true;
    };
    element.addEventListener("playing", onPlaying);
    const timer = setTimeout(() => {
      if (!playing) setQuality("lite");
    }, HD_PATIENCE_MS);
    return () => {
      clearTimeout(timer);
      element.removeEventListener("playing", onPlaying);
    };
  }, [quality, reduced]);

  const media = "absolute inset-0 size-full object-cover";
  const label = "Ayo, chess, draughts and Ludo being played in Nigeria";
  const name = quality === "hd" ? "hero-hd" : "hero-sd";
  return (
    <figure>
      <div className="relative aspect-[4/5] overflow-hidden rounded-2xl border border-white/10 bg-ink-900 shadow-[0_40px_120px_-40px_rgb(24_239_177/0.22)]">
        {reduced ? (
          <img
            src="/media/hero-poster.webp"
            alt={label}
            width={768}
            height={960}
            className={media}
          />
        ) : (
          <video
            key={quality}
            ref={video}
            className={media}
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            poster="/media/hero-poster.webp"
            width={1152}
            height={1440}
            aria-label={label}
          >
            <source src={`/media/${name}.webm`} type="video/webm" />
            <source src={`/media/${name}.mp4`} type="video/mp4" />
          </video>
        )}
        <div className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-white/5 ring-inset" />
        <div className="absolute inset-x-4 bottom-4 flex items-center justify-between gap-3 rounded-full border border-white/10 bg-ink-950/70 py-2 pr-2 pl-4 backdrop-blur-md">
          <span className="text-[13px] text-ink-200">
            <span className="font-semibold text-ink-50">The games we grew up on</span>
          </span>
          <Badge tone="mint">Bounty</Badge>
        </div>
      </div>
      <figcaption className="mt-3 text-right text-[11px] text-ink-500">
        Photos: Amusan John, Kold Shots, Made by Pixels, Eze Joshua / Pexels
      </figcaption>
    </figure>
  );
}

const NAV = [
  ["#how", "How it works"],
  ["#games", "Games"],
  ["#fair", "Fair play"],
] as const;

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
        <div className="hidden items-center gap-1 md:flex">
          {NAV.map(([href, label]) => (
            <a
              key={href}
              href={href}
              className="inline-flex h-8 items-center rounded-full px-3.5 text-[13px] font-medium text-ink-300 transition hover:bg-white/[0.05] hover:text-ink-50"
            >
              {label}
            </a>
          ))}
        </div>
        <ButtonLink href="/app" variant="secondary" className="h-9 px-4 text-[13px]">
          Open app
        </ButtonLink>
      </nav>
    </header>
  );
}

function Hero() {
  return (
    <section className="page-glow relative overflow-hidden">
      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pt-14 pb-20 md:grid-cols-[1.15fr_1fr] md:gap-16 md:pt-24 md:pb-28">
        <div className="animate-rise">
          <h1 className="text-[2.9rem] sm:text-6xl md:text-[4.6rem]">
            <span className="text-fade">Beat me.</span>
            <br />
            <span className="text-mint">Get paid in seconds.</span>
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed font-[380] text-ink-300">
            The games we grew up playing, now with a CKB bounty on the line. Challenge anyone to
            Ayo, draughts, Ludo or chess. Beat the challenger and you&apos;re paid over Fiber the
            moment the game ends. Lose, and you&apos;ve risked nothing.
          </p>
          <div className="mt-9 flex flex-wrap items-start gap-3">
            <InstallButton />
            <ButtonLink href="/app" variant="secondary" size="lg">
              Play in the browser
            </ButtonLink>
          </div>
          <p className="mt-6 text-[13px] text-ink-500">
            Runs on CKB testnet. Free to play, no app store.
          </p>
        </div>
        <div className="animate-rise mx-auto w-full max-w-sm [animation-delay:120ms] md:max-w-none">
          <HeroLoop />
        </div>
      </div>
    </section>
  );
}

const PROOF = [
  { value: "0.3 s", label: "From checkmate to paid, measured on testnet" },
  { value: "10", label: "Games, from Ayo to Battleship" },
  { value: "0 CKB", label: "Held by us. The pot sits in a Fiber hold invoice" },
];

function Proof() {
  return (
    <section className="border-y border-white/[0.06]">
      <dl className="mx-auto grid max-w-6xl divide-white/[0.06] px-5 sm:grid-cols-3 sm:divide-x">
        {PROOF.map((item) => (
          <div key={item.value} className="py-8 sm:px-8 sm:first:pl-0">
            <dt className="font-display text-4xl font-medium tracking-[-0.04em] text-ink-50">
              {item.value}
            </dt>
            <dd className="mt-2 text-sm text-ink-400">{item.label}</dd>
          </div>
        ))}
      </dl>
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

const STEPS = [
  {
    title: "Lock a bounty",
    body: "Pick a game and a bounty, then send the link on WhatsApp or post it for anyone. When they accept, your CKB is locked on Fiber before the first move.",
  },
  {
    title: "Play it out",
    body: "Live games with real clocks. The referee checks every move, so nobody can cheat their way to a win.",
  },
  {
    title: "Settled in seconds",
    body: "They win: the bounty is theirs, paid over Fiber in under a second. You win or it's a draw: the lock is released and it never left your wallet.",
  },
];

function HowItWorks() {
  return (
    <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24 md:py-32">
      <SectionHeading eyebrow="How it works" title="Bounties, not bets.">
        Only the challenger puts CKB down. Whoever accepts risks nothing, so every challenge is a
        gift to anyone good enough to take it.
      </SectionHeading>
      <ol className="mt-14 grid gap-3 md:grid-cols-3">
        {STEPS.map((step, i) => (
          <li key={step.title} className="surface p-7">
            <span className="inline-flex size-8 items-center justify-center rounded-full border border-mint/30 text-sm font-semibold text-mint">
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

const TIER_LABEL: Record<GameTier, string> = {
  headline: "Classic",
  quick: "Quick fire",
  luck: "Luck",
};

function Games() {
  return (
    <section id="games" className="scroll-mt-20 border-t border-white/[0.06] bg-ink-900">
      <div className="mx-auto max-w-6xl px-5 py-24 md:py-32">
        <SectionHeading eyebrow="The games" title="Ten games. Your call.">
          From Ayo, the sowing game played across Yorubaland, to a five-minute chess blitz.
        </SectionHeading>
        <ul className="mt-14 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {GAME_LIST.map((game) => (
            <li
              key={game.id}
              className="surface flex flex-col p-6 transition hover:border-white/20"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold tracking-[0.12em] text-ink-500 uppercase">
                  {TIER_LABEL[game.tier]}
                </span>
                {game.bountyAllowed ? <Badge tone="mint">Bounty</Badge> : <Badge>Free play</Badge>}
              </div>
              <h3 className="mt-5 text-xl text-ink-50">{game.name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-400">{game.tagline}</p>
              <p className="mt-auto pt-5 font-mono text-xs text-ink-500">
                {game.clock.initialMs >= 60_000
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
    body: "Leave for 60 seconds and you forfeit, so nobody can dodge a loss by closing the app. Nobody turned up? The game is void and the bounty comes back.",
  },
  {
    title: "Straight about it",
    body: "BeatMe runs on CKB testnet. Your game wallet is hosted by us, so it is custodial, and it says so. You must be 18 or over to play for a bounty.",
  },
];

function FairPlay() {
  return (
    <section id="fair" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24 md:py-32">
      <SectionHeading eyebrow="Fair by design" title="Built so the money is never in doubt." />
      <div className="mt-14 grid gap-3 sm:grid-cols-2">
        {PRINCIPLES.map((p) => (
          <div key={p.title} className="surface p-7">
            <h3 className="text-xl text-ink-50">{p.title}</h3>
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
      <div className="relative mx-auto max-w-3xl px-5 py-28 text-center md:py-36">
        <p className="eyebrow text-mint">Get the app</p>
        <h2 className="text-fade mt-4 text-4xl md:text-[4rem]">Put it on your home screen.</h2>
        <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed font-[380] text-ink-300">
          No app store, no big download. Install BeatMe straight from your browser: it opens full
          screen, loads instantly and stays under a megabyte, even on a slow connection.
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
