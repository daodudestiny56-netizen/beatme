import type { ReactNode } from "react";

type Tone = "mint" | "gold" | "cream" | "neutral";

const tones: Record<Tone, string> = {
  mint: "border-mint/30 bg-mint/10 text-mint",
  gold: "border-gold/30 bg-gold/10 text-gold",
  cream: "border-cream/30 bg-cream/10 text-cream",
  neutral: "border-white/10 bg-white/[0.04] text-ink-300",
};

/** A small status label: "Bounty", "Free play", "Testnet", "Locked"... */
export function Badge({
  tone = "neutral",
  dot = false,
  children,
}: {
  tone?: Tone;
  dot?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase ${tones[tone]}`}
    >
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  );
}
