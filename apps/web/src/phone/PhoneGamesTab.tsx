/** Phone-mode games: challenges waiting for this player, and every game they're in. */
import { useState } from "react";
import { Link, useLocation } from "wouter";

import { clockLabel } from "../i18n/format.js";
import { useMessages } from "../i18n/I18n.js";
import { Button } from "../ui/Button.js";
import { Avatar, EmptyState, ErrorNote } from "../ui/kit.js";
import { acceptChallenge, declineChallenge, isIncoming, type PhoneGame } from "./games.js";
import { ckb, useNode, usePhoneGames } from "./hooks.js";

const otherName = (g: PhoneGame) =>
  g.amChallenger ? (g.replay.acceptName ?? "…") : g.replay.terms.name;
const otherKey = (g: PhoneGame) => (g.amChallenger ? g.replay.opponent : g.replay.challenger);

function Incoming({ game }: { game: PhoneGame }) {
  const m = useMessages();
  const t = m.phone.games;
  const [, navigate] = useLocation();
  const node = useNode();
  const [error, setError] = useState<unknown>(null);
  const amount = BigInt(game.replay.terms.amount);
  const canAccept =
    amount === 0n || (node.connected && node.channel?.ready && (node.channel?.remote ?? 0n) >= amount);

  return (
    <li className="surface rounded-lg p-4">
      <div className="flex items-center gap-3">
        <Avatar name={game.replay.terms.name} id={game.replay.challenger} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-ink-50">
            {m.common.games[game.replay.terms.game].name}
            <span className="ml-2 text-xs font-normal text-ink-400 tabular-nums">
              {clockLabel(m, game.replay.terms.clock)}
            </span>
          </p>
          <p className="truncate text-sm text-ink-400">{t.from(game.replay.terms.name)}</p>
        </div>
        <span className="font-display font-semibold text-ink-50 tabular-nums">
          {amount === 0n ? m.common.freePlay : `${ckb(amount)} CKB`}
        </span>
      </div>
      {!canAccept && <p className="mt-3 text-sm text-ink-300">{t.needNode}</p>}
      <div className="mt-4 flex gap-2">
        <Button
          className="flex-1"
          disabled={!canAccept}
          onClick={() => {
            setError(null);
            acceptChallenge(game.replay)
              .then(() => navigate(`/g/${game.replay.gameId}`))
              .catch(setError);
          }}
        >
          {amount === 0n ? t.accept : t.acceptPaid(ckb(amount))}
        </Button>
        <Button variant="ghost" onClick={() => void declineChallenge(game.replay).catch(setError)}>
          {t.decline}
        </Button>
      </div>
      <div className="mt-2">
        <ErrorNote error={error} />
      </div>
    </li>
  );
}

function Row({ game }: { game: PhoneGame }) {
  const m = useMessages();
  const t = m.phone.games;
  const r = game.replay;
  const status =
    r.status === "pending"
      ? t.waiting
      : r.status === "declined"
        ? t.declined
        : m.phone.money[game.money];
  return (
    <li>
      <Link
        href={`/g/${r.gameId}`}
        className="surface surface-lift flex items-center gap-3 rounded-lg p-3"
      >
        <Avatar name={otherName(game)} id={otherKey(game)} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-ink-50">
            {m.common.games[r.terms.game].name}
            <span className="ml-2 text-xs font-normal text-ink-400">{t.vs(otherName(game))}</span>
          </p>
          <p className="truncate text-sm text-ink-400">{status}</p>
        </div>
        <span className="font-display font-semibold text-ink-50 tabular-nums">
          {BigInt(r.terms.amount) === 0n ? m.common.freePlay : `${ckb(r.terms.amount)} CKB`}
        </span>
      </Link>
    </li>
  );
}

export function PhoneGamesTab() {
  const m = useMessages();
  const t = m.phone.games;
  const games = usePhoneGames();
  const incoming = games.filter((g) => isIncoming(g));
  // Unanswered old challenges to this phone are simply dropped.
  const rest = games.filter(
    (g) => !incoming.includes(g) && !(g.replay.status === "pending" && !g.amChallenger),
  );

  return (
    <div className="space-y-8">
      <Link
        href="/practice"
        className="surface surface-lift flex items-center gap-4 rounded-xl p-4"
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-mint/10 text-xl text-mint">
          ♟
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink-50">{m.phone.practice.title}</span>
          <span className="mt-1 block text-sm text-ink-400">{m.phone.practice.intro}</span>
          <span className="mt-2 block text-xs font-semibold text-mint">
            {m.phone.practice.noBet}
          </span>
        </span>
        <span className="text-xl text-ink-400" aria-hidden>
          →
        </span>
      </Link>
      <Link href="/shop" className="surface surface-lift flex items-center gap-4 rounded-xl p-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-amber-300/10 text-xl text-amber-200">
          ✦
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink-50">{m.phone.shop.title}</span>
          <span className="mt-1 block text-sm text-ink-400">{m.phone.shop.intro}</span>
          <span className="mt-2 block text-xs font-semibold text-amber-100">
            {m.phone.shop.demoOnly}
          </span>
        </span>
        <span className="text-xl text-ink-400" aria-hidden>
          →
        </span>
      </Link>
      {incoming.length > 0 && (
        <section>
          <h2 className="eyebrow text-mint">{t.incoming}</h2>
          <ul className="mt-3 space-y-3">
            {incoming.map((g) => (
              <Incoming key={g.replay.gameId} game={g} />
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2 className="eyebrow text-ink-400">{t.yours}</h2>
        {rest.length === 0 ? (
          <div className="mt-3">
            <EmptyState title={t.none} />
          </div>
        ) : (
          <ul className="mt-3 space-y-2">
            {rest.map((g) => (
              <Row key={g.replay.gameId} game={g} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
