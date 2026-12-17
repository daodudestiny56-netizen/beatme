/** Challenge a player phone to phone: game, bounty (up to what both nodes can carry) and clock. */
import { PHONE_BOUNTY_MAX, PHONE_GAMES, type PhoneGameId } from "@beatme/p2p";
import { GAMES, clockPresets, sameClock, type TimeControl } from "@beatme/shared";
import { useState } from "react";
import { useLocation } from "wouter";

import { useMessages } from "../i18n/I18n.js";
import { clockLabel } from "../i18n/format.js";
import { Button } from "../ui/Button.js";
import { ErrorNote, Sheet, Spinner } from "../ui/kit.js";
import { SHANNONS } from "./config.js";
import { sendChallenge } from "./games.js";
import { ckb, useNode } from "./hooks.js";
import type { SeenPlayer } from "./nostr.js";

const AMOUNTS = [0n, 5n, 10n, 25n, 40n, 100n].map((n) => n * SHANNONS);

const chip = (active: boolean) =>
  `h-9 rounded-md border px-3 text-sm font-semibold ${active ? "border-mint bg-mint/10 text-mint" : "border-white/10 text-ink-200 hover:border-white/25"}`;

export function ChallengeSheet({
  player,
  onClose,
}: {
  player: SeenPlayer | null;
  onClose: () => void;
}) {
  const m = useMessages();
  const t = m.phone.challenge;
  const [, navigate] = useLocation();
  const node = useNode();
  const [game, setGame] = useState<PhoneGameId>("chess");
  const [amount, setAmount] = useState(0n);
  const [clock, setClock] = useState<TimeControl | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const chosenClock = clock ?? GAMES[game].clock;
  const ready = node.connected && node.channel?.ready;
  // A bounty must fit in my channel and in theirs, and under phone mode's cap.
  const max = (() => {
    if (!ready || !player) return 0n;
    const mine = node.channel!.local - SHANNONS; // leave room for routing fees
    const theirs = BigInt(player.canReceive);
    const cap = [mine, theirs, PHONE_BOUNTY_MAX].reduce((a, b) => (a < b ? a : b));
    return cap > 0n ? cap : 0n;
  })();
  const problem = amount > 0n && !ready ? t.needNode : amount > max ? t.tooMuch(ckb(max)) : null;

  const send = async () => {
    if (!player) return;
    setBusy(true);
    setError(null);
    try {
      const gameId = await sendChallenge(player.pubkey, {
        game,
        clock: chosenClock,
        amount: amount.toString(),
      });
      onClose();
      navigate(`/g/${gameId}`);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={player !== null} onClose={onClose} title={player ? t.title(player.name) : ""}>
      <div className="space-y-6">
        <fieldset>
          <legend className="eyebrow text-ink-400">{t.game}</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {PHONE_GAMES.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setGame(id);
                  setClock(null);
                }}
                className={chip(game === id)}
                aria-pressed={game === id}
              >
                {m.common.games[id].name}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="eyebrow text-ink-400">{t.bounty}</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {AMOUNTS.map((value) => (
              <button
                key={value.toString()}
                type="button"
                onClick={() => setAmount(value)}
                disabled={value > 0n && value > max}
                className={`${chip(amount === value)} disabled:opacity-35`}
                aria-pressed={amount === value}
              >
                {value === 0n ? t.free : `${ckb(value)} CKB`}
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-ink-400">{ready ? t.tooMuch(ckb(max)) : t.needNode}</p>
        </fieldset>

        <fieldset>
          <legend className="eyebrow text-ink-400">{t.time}</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {clockPresets(game).map((preset) => {
              const active = sameClock(preset, chosenClock);
              return (
                <button
                  key={`${preset.initialMs}+${preset.incrementMs}`}
                  type="button"
                  onClick={() => setClock(preset)}
                  className={`${chip(active)} tabular-nums`}
                  aria-pressed={active}
                >
                  {clockLabel(m, preset)}
                </button>
              );
            })}
          </div>
        </fieldset>

        {problem && <p className="text-sm text-ink-100">{problem}</p>}
        <ErrorNote error={error} />
        <Button
          size="lg"
          className="w-full"
          disabled={busy || problem !== null}
          onClick={() => void send()}
        >
          {busy && <Spinner />}
          {amount === 0n ? t.send : t.sendPaid(ckb(amount))}
        </Button>
      </div>
    </Sheet>
  );
}
