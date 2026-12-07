import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { Link } from "wouter";

import { buttonClass, type ButtonStyle } from "./button-styles.js";

interface Style extends ButtonStyle {
  children: ReactNode;
}

/** One lap of the light around a button's edge. */
const LAP_MS = 3600;

/**
 * A light travelling around the button's border. It is an SVG outline rather than a rotating
 * gradient, so it moves at the same speed along every edge, whatever the button's shape. Every
 * button starts its lap from the same moment (the page's time origin), so all of them stay in step.
 */
export function Beam() {
  return (
    <svg className="beam" aria-hidden ref={syncLap}>
      <rect className="beam-glow" pathLength={100} />
      <rect className="beam-line" pathLength={100} />
    </svg>
  );
}

/** Starts this button's lap where every other button's lap is right now. */
function syncLap(svg: SVGSVGElement | null) {
  if (!svg) return;
  svg.style.setProperty("--lap-offset", `-${Math.round(performance.now() % LAP_MS)}ms`);
}

export function Button({
  variant,
  size,
  className,
  children,
  ...props
}: Style & ComponentPropsWithoutRef<"button">) {
  return (
    <button type="button" className={buttonClass({ variant, size, className })} {...props}>
      {children}
      <Beam />
    </button>
  );
}

export function ButtonLink({
  variant,
  size,
  className,
  children,
  ...props
}: Style & { href: string } & Omit<ComponentPropsWithoutRef<"a">, "href">) {
  return (
    <Link className={buttonClass({ variant, size, className })} {...props}>
      {children}
      <Beam />
    </Link>
  );
}
