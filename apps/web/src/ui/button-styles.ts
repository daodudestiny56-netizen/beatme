/** Button looks, shared by <Button> and <ButtonLink>. */
export type Variant = "primary" | "secondary" | "ghost";
export type Size = "md" | "lg";

export interface ButtonStyle {
  variant?: Variant;
  size?: Size;
  className?: string;
}

// `relative isolate` holds the travelling border light (the <Beam> in Button.tsx).
const base =
  "relative isolate inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold " +
  "transition duration-300 ease-out-expo hover:-translate-y-px active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40";

const variants: Record<Variant, string> = {
  // Mint fill with black text: the one call to action on a screen. A white light on the rim.
  primary: "btn-primary bg-mint text-ink-950 hover:bg-mint-soft hover:shadow-glow",
  // Panel with a hairline, as on tokenaires.cc. A mint light on the rim.
  secondary:
    "btn-secondary border border-white/[0.13] bg-ink-850 text-ink-50 hover:border-white/25 hover:bg-ink-800 hover:shadow-[0_10px_30px_-12px_rgb(0_0_0/0.8)]",
  // Text buttons: the light only appears on hover.
  ghost: "btn-ghost text-ink-200 hover:bg-white/[0.06] hover:text-ink-50",
};

const sizes: Record<Size, string> = {
  // At least 44px tall: comfortable to tap.
  md: "h-11 px-5 text-sm",
  lg: "h-13 px-7 text-[15px]",
};

export const buttonClass = ({ variant = "primary", size = "md", className = "" }: ButtonStyle) =>
  `${base} ${variants[variant]} ${sizes[size]} ${className}`;
