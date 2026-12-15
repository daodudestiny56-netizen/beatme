/** Small building blocks used across the app screens. */
import { formatCkb, type BountyStatus } from "@beatme/shared";
import { useEffect, type ReactNode } from "react";

import { ApiError } from "../api/client.js";
import { useMessages } from "../i18n/I18n.js";
import { Badge } from "./Badge.js";

export function Spinner({ className = "size-5" }: { className?: string }) {
  return (
    <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.2" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/**
 * A CKB amount from shannons: "10 CKB". A zero bounty reads "Free play"; pass `balance` for
 * wallet amounts, where zero is just "0 CKB".
 */
export function Amount({
  shannons,
  className = "",
  balance = false,
}: {
  shannons: string;
  className?: string;
  balance?: boolean;
}) {
  const m = useMessages();
  if (shannons === "0" && !balance) {
    return <span className={className}>{m.common.freePlay}</span>;
  }
  return (
    <span className={`tabular-nums ${className}`}>
      {formatCkb(shannons)} <span className="text-[0.8em] opacity-70">CKB</span>
    </span>
  );
}

const TONE: Record<BountyStatus, "mint" | "white" | "neutral"> = {
  posted: "white",
  accepted: "white",
  locking: "white",
  locked: "mint",
  in_game: "mint",
  paid: "mint",
  released: "neutral",
  finished: "neutral",
  lock_failed: "neutral",
  cancelled: "neutral",
};

export function StatusPill({ status }: { status: BountyStatus }) {
  const m = useMessages();
  return (
    <Badge tone={TONE[status]} dot>
      {m.common.status[status]}
    </Badge>
  );
}

/** Initials on a colour picked from the user id, so each player is recognisable. */
export function Avatar({
  name,
  id,
  size = 36,
  frame = "default",
}: {
  name: string;
  id: string;
  size?: number;
  frame?: "default" | "gold";
}) {
  const hues = ["#18efb1", "#b2ffe2", "#0b9e74", "#f6f6f3", "#a1a1aa"];
  const hue = hues[[...id].reduce((sum, c) => sum + c.charCodeAt(0), 0) % hues.length]!;
  const initials = name
    .replace(/^Player /, "")
    .slice(0, 2)
    .toUpperCase();
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-md font-display font-bold text-ink-950 ${frame === "gold" ? "ring-2 ring-amber-300 ring-offset-2 ring-offset-ink-950" : ""}`}
      style={{ width: size, height: size, background: hue, fontSize: size * 0.36 }}
      aria-hidden
    >
      {initials}
    </span>
  );
}

/** A bottom sheet on phones, a centred dialog on wider screens. */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const m = useMessages();
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center sm:items-center"
      role="dialog"
      aria-modal
      aria-label={title}
    >
      <button
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        aria-label={m.common.close}
        onClick={onClose}
      />
      <div className="animate-rise relative max-h-[90dvh] w-full overflow-y-auto rounded-t-xl border border-white/10 bg-ink-850 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:max-w-md sm:rounded-xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-ink-50">{title}</h2>
          <button
            onClick={onClose}
            className="rounded-md p-2 text-ink-400 hover:bg-white/5 hover:text-ink-50"
            aria-label={m.common.close}
          >
            <svg
              viewBox="0 0 24 24"
              className="size-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ErrorNote({ error }: { error: unknown }) {
  const m = useMessages();
  if (!error) return null;
  // Known codes read in the player's language; codes whose server message carries live numbers
  // (balances, limits) have no translation and keep the server's text.
  const translated =
    error instanceof ApiError
      ? error.code === "network"
        ? m.common.offline
        : m.common.errors[error.code]
      : "";
  const message = translated || (error instanceof Error ? error.message : m.common.somethingWrong);
  return (
    <p
      className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
      role="alert"
    >
      {message}
    </p>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-white/10 px-5 py-8 text-center">
      <p className="font-medium text-ink-200">{title}</p>
      {children && <p className="mt-1 text-sm text-ink-400">{children}</p>}
    </div>
  );
}
