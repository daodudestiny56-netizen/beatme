import { GameRules } from "../ui/GameRules.js";
/** A phone-to-phone game: the board, both clocks, and what happens to the bounty. */
import { liveClocks } from "@beatme/p2p";
import type { Seat } from "@beatme/shared";
import { useEffect, useState } from "react";
import { Link } from "wouter";

import { BOARDS } from "../app/board-registry.js";
import { fmtClock, outcomeText } from "../app/game-text.js";
import { useMessages } from "../i18n/I18n.js";
import { Button } from "../ui/Button.js";
import { Avatar, ErrorNote, Spinner } from "../ui/kit.js";
import { acceptDraw, offerDraw, playMove, resign, type PhoneGame } from "./games.js";
import { ckb, usePhoneGames } from "./hooks.js";
import { myPubkey, watchGame } from "./nostr.js";
import { useCosmetics } from "./cosmetics.js";

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}

/** The preimage the opponent published after settling, for anyone to check. */
function preimageOf(game: PhoneGame): string | null {
  for (const event of game.thread.events) {
    if (event.pubkey !== game.replay.opponent) continue;
    try {
      const body = JSON.parse(event.content) as { type?: string; preimage?: string };
      if (body.type === "result" && body.preimage) return body.preimage;
    } catch {
      // not a result
    }
  }
  return null;
}

export function PhoneGamePage({ id }: { id: string }) {
  const m = useMessages();
  const t = m.phone.game;
  const games = usePhoneGames();
  const cosmetics = useCosmetics();
  const game = games.find((g) => g.replay.gameId === id);
  const [confirmResign, setConfirmResign] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const now = useNow(game?.replay.status === "active");

  useEffect(() => watchGame(id), [id]);

  if (!game) return <Spinner className="size-6 text-ink-400" />;
  const r = game.replay;
  const me = game.mySeat;
  const Board = BOARDS[r.terms.game];
  const clocks = liveClocks(r, now);
  const active = r.status === "active";
  const myTurn = me !== null && active && r.toMove.includes(me);
  const amount = BigInt(r.terms.amount);
  const nameOf = (seat: Seat) => (r.seats[seat] === myPubkey ? t.you : realName(seat));
  const realName = (seat: Seat) =>
    r.seats[seat] === r.challenger ? r.terms.name : (r.acceptName ?? "…");
  const order: Seat[] = me === 1 ? [0, 1] : [1, 0];
  const act = (task: Promise<unknown>) => {
    setError(null);
    task.catch(setError);
  };

  const bar = (seat: Seat) => {
    const running = active && r.toMove.includes(seat);
    const ms = clocks[seat];
    return (
      <div
        className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 ${running ? "border-mint/40 bg-mint/[0.05]" : "border-white/[0.07] bg-ink-850"}`}
      >
        <Avatar
          name={realName(seat)}
          id={r.seats[seat]}
          size={32}
          frame={r.seats[seat] === myPubkey ? cosmetics.avatarFrame : "default"}
        />
        <p className="min-w-0 flex-1 truncate text-sm font-semibold text-ink-50">{nameOf(seat)}</p>
        <span
          className={`rounded-md px-2.5 py-1 font-mono text-lg tabular-nums ${running ? (ms < 20_000 ? "bg-danger/20 text-danger" : "bg-mint text-ink-950") : "bg-ink-800 text-ink-300"}`}
        >
          {fmtClock(ms)}
        </span>
      </div>
    );
  };

  const result = r.outcome ? outcomeText(m, r.outcome, me) : null;
  const iWon = r.outcome?.kind === "win" && r.outcome.winner === me;
  const preimage = preimageOf(game);
  const moneyLine = (() => {
    if (amount === 0n || !r.outcome) return null;
    const value = ckb(amount);
    if (game.money === "paid") return iWon ? t.paidToYou(value) : t.paidToThem(value);
    if (game.money === "returned")
      return game.amChallenger ? t.returnedToYou(value) : t.returnedToThem(value);
    return m.phone.money[game.money];
  })();

  return (
    <div className="space-y-4">
      {me !== null && !r.outcome && <GameRules key={id} game={r.terms.game} />}
      <div className="flex items-center justify-between text-sm">
        <Link href="/games" className="text-ink-400 hover:text-ink-50">
          ← {t.back}
        </Link>
        <span className="text-ink-300">
          {m.common.games[r.terms.game].name} ·{" "}
          {amount === 0n ? m.common.freePlay : `${ckb(amount)} CKB`}
        </span>
      </div>

      {r.status === "pending" && (
        <p className="surface rounded-lg p-4 text-sm text-ink-200">{t.pendingTitle}</p>
      )}
      {r.status === "declined" && (
        <p className="surface rounded-lg p-4 text-sm text-ink-200">{t.declinedTitle}</p>
      )}
      {r.status === "locking" && (
        <div className="surface rounded-lg p-4">
          <p className="flex items-center gap-2 font-semibold text-ink-50">
            <Spinner className="size-4 text-mint" />
            {t.lockingTitle}
          </p>
          <p className="mt-1 text-sm text-ink-300">{t.lockingBody}</p>
          <p className="mt-2 text-xs text-ink-500">{m.phone.money[game.money]}</p>
        </div>
      )}
      {game.problem && <ErrorNote error={new Error(game.problem)} />}

      {(active || r.status === "finished") && (
        <>
          {bar(order[0]!)}
          <Board
            view={r.module.view(r.state, me) as unknown}
            seat={me}
            myTurn={myTurn}
            active={active}
            onMove={(move) => act(playMove(r, move))}
            connectFourTheme={cosmetics.connectFourTheme}
          />
          {bar(order[1]!)}
        </>
      )}

      {active && (
        <div className="space-y-3">
          <p className="text-center text-sm font-semibold text-ink-200">
            {myTurn ? t.yourTurn : t.theirTurn}
            {amount > 0n && (
              <span className="ml-2 text-xs font-normal text-mint">· {m.phone.money.locked}</span>
            )}
          </p>
          {r.drawOffer && r.drawOffer.seat !== me && (
            <Button className="w-full" variant="secondary" onClick={() => act(acceptDraw(r))}>
              {t.theyOfferDraw} · {t.acceptDraw}
            </Button>
          )}
          <div className="flex gap-2">
            <Button
              variant="ghost"
              className="flex-1"
              disabled={r.drawOffer?.seat === me}
              onClick={() => act(offerDraw(r))}
            >
              {r.drawOffer?.seat === me ? t.drawOffered : t.offerDraw}
            </Button>
            {confirmResign ? (
              <Button variant="secondary" className="flex-1" onClick={() => act(resign(r))}>
                {t.confirmResign}
              </Button>
            ) : (
              <Button variant="ghost" className="flex-1" onClick={() => setConfirmResign(true)}>
                {t.resign}
              </Button>
            )}
          </div>
        </div>
      )}

      {result && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={result.title}
        >
          <section className="surface max-h-full w-full max-w-sm overflow-y-auto rounded-2xl p-7 text-center shadow-2xl">
            <p
              className={`font-display text-4xl font-semibold ${iWon ? "text-mint" : "text-ink-50"}`}
            >
              {result.title}
            </p>
            {result.detail && <p className="mt-2 text-sm text-ink-300">{result.detail}</p>}
            {moneyLine && <p className="mt-4 text-sm font-semibold text-ink-100">{moneyLine}</p>}
            <p className="mt-2 text-xs text-ink-500">{t.moves(r.moves.length)}</p>
            {preimage && r.invoice && (
              <details className="rounded-lg border border-white/[0.07] p-4 text-xs text-ink-400">
                <summary className="cursor-pointer font-semibold text-ink-200">{t.proof}</summary>
                <p className="mt-2">{t.proofBody}</p>
                <p className="mt-2 font-mono break-all">preimage {preimage}</p>
                <p className="mt-1 font-mono break-all">hash {r.invoice.paymentHash}</p>
              </details>
            )}
            <Link
              className="mt-6 block rounded-lg bg-mint px-4 py-3 font-semibold text-ink-950"
              href="/games"
            >
              {t.back}
            </Link>
          </section>
        </div>
      )}

      <ErrorNote error={error} />
    </div>
  );
}
