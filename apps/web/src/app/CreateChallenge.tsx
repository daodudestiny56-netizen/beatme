import {
  BOUNTY_MAX,
  BOUNTY_MIN,
  CLOCK_LIMITS,
  ckbToShannons,
  clockPresets,
  formatCkb,
  formatClock,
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
import { Button } from "../ui/Button.js";
import { ErrorNote, Sheet, Spinner } from "../ui/kit.js";

const PRESETS = ["5", "10", "25", "50"];

/** Pick a bounty and who can play, then post the challenge. */
export function CreateChallenge({ game, onClose }: { game: GameInfo | null; onClose: () => void }) {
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
      if (shannons < BOUNTY_MIN || shannons > BOUNTY_MAX)
        problem = "Choose between 1 and 1,000 CKB.";
      else if (shannons > cap) {
        problem = `New accounts can post up to ${formatCkb(cap)} CKB. Your limit grows as your account gets older.`;
      } else if (wallet.data && shannons > BigInt(wallet.data.wallet.available)) {
        problem = `You have ${formatCkb(wallet.data.wallet.available)} CKB. Claim test CKB in your wallet.`;
      }
    } catch {
      problem = "Enter an amount like 10 or 2.5.";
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
    <Sheet open={game !== null} onClose={onClose} title={game ? `Challenge: ${game.name}` : ""}>
      {game && (
        <div className="space-y-6">
          <p className="text-sm text-ink-300">{game.tagline}</p>

          <fieldset>
            <legend className="eyebrow text-ink-400">Bounty</legend>
            {freeOnly ? (
              <p className="mt-3 text-sm text-ink-300">
                {game.name} is a game of luck, so it is free play only.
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
                      aria-label="Bounty in CKB"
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
                    Free play
                  </button>
                </div>
                <p className="mt-3 text-xs text-ink-400">
                  Only you put CKB in. If your opponent wins, it&apos;s theirs; otherwise it comes
                  back to you.
                  {cap < BOUNTY_MAX && ` Your limit for now: ${formatCkb(cap)} CKB.`}
                </p>
              </>
            )}
          </fieldset>

          <fieldset>
            <legend className="eyebrow text-ink-400">Time each</legend>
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
                    {formatClock(preset)}
                  </button>
                );
              })}
              <button
                onClick={() => setCustom(true)}
                className={`h-9 rounded-md border px-3 text-sm font-semibold ${custom ? "border-mint bg-mint/10 text-mint" : "border-white/10 text-ink-200 hover:border-white/25"}`}
                aria-pressed={custom}
              >
                Custom
              </button>
            </div>
            {custom && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <ClockField label="Minutes" value={customMinutes} onChange={setCustomMinutes} />
                <ClockField
                  label="+ seconds a move"
                  value={customIncrement}
                  onChange={setCustomIncrement}
                />
              </div>
            )}
            <p className="mt-3 text-xs text-ink-400">
              {clockOk
                ? `Each player gets ${formatClock(clock)}. Run out and you lose.`
                : `Choose ${CLOCK_LIMITS.minInitialMs / 60_000} to ${CLOCK_LIMITS.maxInitialMs / 60_000} minutes, plus 0 to ${CLOCK_LIMITS.maxIncrementMs / 1000} seconds a move.`}
            </p>
          </fieldset>

          <fieldset>
            <legend className="eyebrow text-ink-400">Who can play</legend>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {(
                [
                  ["friend", "A friend", "Share a private link"],
                  ["open", "Anyone", "List it on the open board"],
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
            {isFree ? "Create free game" : `Post ${formatCkb(shannons ?? 0n)} CKB bounty`}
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
