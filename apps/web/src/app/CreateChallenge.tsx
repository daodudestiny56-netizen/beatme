import {
  BOUNTY_MAX,
  BOUNTY_MIN,
  CLOCK_LIMITS,
  ckbToShannons,
  clockPresets,
  formatCkb,
  isClockAllowed,
  sameClock,
  type BountyMode,
  type GameInfo,
  type TimeControl,
} from "@beatme/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useLocation } from "wouter";

import { api } from "../api/client.js";
import { useMe, useWallet } from "../api/queries.js";
import { clockLabel } from "../i18n/format.js";
import { useMessages } from "../i18n/I18n.js";
import { Button } from "../ui/Button.js";
import { ErrorNote, Sheet, Spinner } from "../ui/kit.js";

const PRESETS = ["5", "10", "25", "50"];

/** Pick a bounty and who can play, then post the challenge. */
export function CreateChallenge({ game, onClose }: { game: GameInfo | null; onClose: () => void }) {
  const m = useMessages();
  const t = m.games.create;
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const wallet = useWallet();
  const me = useMe();
  const cap = me.data ? BigInt(me.data.bountyCap) : BOUNTY_MAX;
  const [amount, setAmount] = useState("10");
  const [free, setFree] = useState(false);
  const [mode, setMode] = useState<BountyMode>("friend");
  // null means the game's standard clock, so switching games starts from that game's default.
  const [picked, setPicked] = useState<TimeControl | null>(null);
  const [custom, setCustom] = useState(false);
  const [customMinutes, setCustomMinutes] = useState("10");
  const [customIncrement, setCustomIncrement] = useState("5");

  const clock: TimeControl | null = custom
    ? {
        initialMs: Math.round(Number(customMinutes) * 60_000),
        incrementMs: Math.round(Number(customIncrement) * 1000),
      }
    : (picked ?? game?.clock ?? null);
  const clockOk = clock !== null && isClockAllowed(clock);

  const freeOnly = game ? !game.bountyAllowed : false;
  const isFree = free || freeOnly;
  let shannons: bigint | null = null;
  let problem: string | null = null;
  if (!isFree) {
    try {
      shannons = ckbToShannons(amount);
      if (shannons < BOUNTY_MIN || shannons > BOUNTY_MAX) problem = t.problems.range;
      else if (shannons > cap) {
        problem = t.problems.cap(formatCkb(cap));
      } else if (wallet.data && shannons > BigInt(wallet.data.wallet.available)) {
        problem = t.problems.balance(formatCkb(wallet.data.wallet.available));
      }
    } catch {
      problem = t.problems.format;
    }
  }

  const create = useMutation({
    mutationFn: () =>
      api("createBounty", {
        body: {
          gameId: game!.id,
          amount: isFree ? "0" : shannons!.toString(),
          mode,
          clock: clock!,
        },
      }),
    onSuccess: ({ bounty }) => {
      void queryClient.invalidateQueries({ queryKey: ["bounties"] });
      onClose();
      navigate(`/b/${bounty.id}`);
    },
  });

  return (
    <Sheet
      open={game !== null}
      onClose={onClose}
      title={game ? t.title(m.common.games[game.id].name) : ""}
    >
      {game && (
        <div className="space-y-6">
          <p className="text-sm text-ink-300">{m.common.games[game.id].tagline}</p>

          <fieldset>
            <legend className="eyebrow text-ink-400">{t.bounty}</legend>
            {freeOnly ? (
              <p className="mt-3 text-sm text-ink-300">
                {t.luckOnly(m.common.games[game.id].name)}
              </p>
            ) : (
              <>
                <div className="mt-3 flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      inputMode="decimal"
                      value={isFree ? "0" : amount}
                      disabled={isFree}
                      onChange={(event) => setAmount(event.target.value.replace(",", "."))}
                      className="h-12 w-full rounded-md border border-white/10 bg-ink-900 px-4 pr-14 font-display text-xl font-semibold text-ink-50 tabular-nums outline-none focus:border-mint disabled:opacity-40"
                      aria-label={t.amountLabel}
                    />
                    <span className="absolute top-1/2 right-4 -translate-y-1/2 text-sm text-ink-400">
                      CKB
                    </span>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {PRESETS.map((preset) => (
                    <button
                      key={preset}
                      onClick={() => {
                        setFree(false);
                        setAmount(preset);
                      }}
                      className={`h-9 rounded-md border px-3 text-sm font-semibold ${!isFree && amount === preset ? "border-mint bg-mint/10 text-mint" : "border-white/10 text-ink-200 hover:border-white/25"}`}
                    >
                      {preset}
                    </button>
                  ))}
                  <button
                    onClick={() => setFree((f) => !f)}
                    className={`h-9 rounded-md border px-3 text-sm font-semibold ${free ? "border-mint bg-mint/10 text-mint" : "border-white/10 text-ink-200 hover:border-white/25"}`}
                  >
                    {m.common.freePlay}
                  </button>
                </div>
                <p className="mt-3 text-xs text-ink-400">
                  {t.onlyYou}
                  {cap < BOUNTY_MAX && ` ${t.limitNow(formatCkb(cap))}`}
                </p>
              </>
            )}
          </fieldset>

          <fieldset>
            <legend className="eyebrow text-ink-400">{t.timeEach}</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {clockPresets(game.id).map((preset) => {
                const active = !custom && clock !== null && sameClock(clock, preset);
                return (
                  <button
                    key={`${preset.initialMs}+${preset.incrementMs}`}
                    onClick={() => {
                      setCustom(false);
                      setPicked(preset);
                    }}
                    className={`h-9 rounded-md border px-3 text-sm font-semibold tabular-nums ${active ? "border-mint bg-mint/10 text-mint" : "border-white/10 text-ink-200 hover:border-white/25"}`}
                    aria-pressed={active}
                  >
                    {clockLabel(m, preset)}
                  </button>
                );
              })}
              <button
                onClick={() => setCustom(true)}
                className={`h-9 rounded-md border px-3 text-sm font-semibold ${custom ? "border-mint bg-mint/10 text-mint" : "border-white/10 text-ink-200 hover:border-white/25"}`}
                aria-pressed={custom}
              >
                {t.custom}
              </button>
            </div>
            {custom && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <ClockField label={t.minutes} value={customMinutes} onChange={setCustomMinutes} />
                <ClockField
                  label={t.increment}
                  value={customIncrement}
                  onChange={setCustomIncrement}
                />
              </div>
            )}
            <p className="mt-3 text-xs text-ink-400">
              {clockOk
                ? t.clockSummary(clockLabel(m, clock))
                : t.clockLimits(
                    CLOCK_LIMITS.minInitialMs / 60_000,
                    CLOCK_LIMITS.maxInitialMs / 60_000,
                    CLOCK_LIMITS.maxIncrementMs / 1000,
                  )}
            </p>
          </fieldset>

          <fieldset>
            <legend className="eyebrow text-ink-400">{t.whoCanPlay}</legend>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {(
                [
                  ["friend", t.modeFriend, t.modeFriendHint],
                  ["open", t.modeOpen, t.modeOpenHint],
                ] as const
              ).map(([value, label, hint]) => (
                <button
                  key={value}
                  onClick={() => setMode(value)}
                  className={`rounded-md border p-3 text-left ${mode === value ? "border-mint bg-mint/[0.06]" : "border-white/10 hover:border-white/25"}`}
                  aria-pressed={mode === value}
                >
                  <span className="block font-semibold text-ink-50">{label}</span>
                  <span className="text-xs text-ink-400">{hint}</span>
                </button>
              ))}
            </div>
          </fieldset>

          {problem && <p className="text-sm text-ink-100">{problem}</p>}
          <ErrorNote error={create.error} />
          <Button
            size="lg"
            className="w-full"
            disabled={problem !== null || !clockOk || create.isPending}
            onClick={() => create.mutate()}
          >
            {create.isPending && <Spinner />}
            {isFree ? t.createFree : t.post(formatCkb(shannons ?? 0n))}
          </Button>
        </div>
      )}
    </Sheet>
  );
}

function ClockField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="text-xs text-ink-400">{label}</span>
      <input
        inputMode="decimal"
        value={value}
        onChange={(event) => onChange(event.target.value.replace(",", "."))}
        className="mt-1 h-11 w-full rounded-md border border-white/10 bg-ink-900 px-3 font-display text-lg font-semibold text-ink-50 tabular-nums outline-none focus:border-mint"
      />
    </label>
  );
}
