import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { Link } from "wouter";

import { buttonClass, type ButtonStyle } from "./button-styles.js";

interface Style extends ButtonStyle {
  children: ReactNode;
}

export function Button({
  variant,
  size,
  className,
  ...props
}: Style & ComponentPropsWithoutRef<"button">) {
  return <button type="button" className={buttonClass({ variant, size, className })} {...props} />;
}

export function ButtonLink({
  variant,
  size,
  className,
  ...props
}: Style & { href: string } & Omit<ComponentPropsWithoutRef<"a">, "href">) {
  return <Link className={buttonClass({ variant, size, className })} {...props} />;
}
