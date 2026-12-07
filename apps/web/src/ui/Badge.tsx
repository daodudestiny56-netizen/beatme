import type { ReactNode } from "react";

type Tone = "mint" | "white" | "neutral";

const tones: Record<Tone, string> = {
  mint: "border-mint/[0.14] bg-mint/[0.04] text-mint/80",
  white: "border-white/25 bg-white/[0.08] text-ink-50",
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
