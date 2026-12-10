import {
  formatCkb,
  type BountyStatus,
  type GameOutcome,
  type GameSnapshot,
  type Seat,
} from "@beatme/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";

import { api } from "../api/client.js";
import { useBounty } from "../api/queries.js";
import { gameSocket, type SocketStatus } from "../api/socket.js";
import type { Messages } from "../i18n/en/index.js";
import { useMessages } from "../i18n/I18n.js";
import { Button } from "../ui/Button.js";
import { Amount, Avatar, ErrorNote, Spinner } from "../ui/kit.js";
import { BOARDS } from "./board-registry.js";
import { outcomeDetail } from "./outcome-detail.js";

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}

const fmtClock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

function outcomeText(
  m: Messages,
  outcome: GameOutcome,
  mySeat: Seat | null,
): { title: string; detail: string } {
  const t = m.play.outcome;
  if (outcome.kind === "void") return { title: t.gameVoid, detail: t.void[outcome.reason] };
  if (outcome.kind === "draw")
    return {
      title: t.draw,
      detail:
        outcome.detail !== undefined
          ? outcomeDetail(m, outcome.detail)
          : outcome.reason === "agreement"
            ? t.agreedDraw
            : "",
    };
  const why = {
    rules: outcome.detail !== undefined ? outcomeDetail(m, outcome.detail) : t.won,
    resign: t.resign,
    timeout: t.timeout,
    abandon: t.abandon,
  }[outcome.reason];
  if (mySeat === null) return { title: t.seatWins(outcome.winner + 1), detail: why };
  return outcome.winner === mySeat
    ? { title: t.youWon, detail: why }
    : { title: t.youLost, detail: why };
}

function PaymentNote({
  status,
  amount,
  iWon,
  amChallenger,
}: {
  status: BountyStatus | null;
  amount: string;
  iWon: boolean;
  amChallenger: boolean;
}) {
  const t = useMessages().play.payment;
  if (amount === "0") return <p className="text-sm text-ink-400">{t.freePlay}</p>;
  if (status === "paid") {
    return iWon && !amChallenger ? (
      <p className="text-mint">{t.paidToYou(formatCkb(amount))}</p>
    ) : (
      <p className="text-ink-300">{t.paidToOpponent(formatCkb(amount))}</p>
    );
  }
  if (status === "released") {
    return (
      <p className="text-ink-300">
        {amChallenger ? t.lockReleased(formatCkb(amount)) : t.releasedToChallenger}
      </p>
    );
  }
  return (
    <p className="flex items-center justify-center gap-2 text-ink-300">
      <Spinner className="size-4" /> {t.settling}
    </p>
  );
}

export function GamePage({ id }: { id: string }) {
  const [, navigate] = useLocation();
  const m = useMessages();
  const drawDeclined = m.play.drawDeclined;
  const queryClient = useQueryClient();
  // The latest snapshot from the socket, with the local time it arrived (for smooth clocks).
  const [live, setLive] = useState<{ game: GameSnapshot; at: number } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [drawOffer, setDrawOffer] = useState<Seat | null>(null);
  const [away, setAway] = useState<number | null>(null);
  const [payment, setPayment] = useState<BountyStatus | null>(null);
  const [status, setStatus] = useState<SocketStatus>(gameSocket.status);
  const [confirmResign, setConfirmResign] = useState(false);
  const [confirmReport, setConfirmReport] = useState(false);
  const [reported, setReported] = useState(false);

  const initial = useQuery({
    queryKey: ["game", id],
    queryFn: async () => (await api("getGame", { params: { id } })).game,
  });
  const game = live?.game ?? initial.data ?? null;
  const receivedAt = live?.at ?? initial.dataUpdatedAt;

  useEffect(() => {
    const unsubscribe = gameSocket.subscribe((message) => {
      if ("gameId" in message && message.gameId !== id) return;
      switch (message.type) {
        case "state":
          if (message.game.id !== id) return;
          setLive({ game: message.game, at: Date.now() });
          setDrawOffer(message.game.drawOfferBy);
          break;
        case "move_rejected":
          setNotice(message.reason);
          break;
        case "draw_offered":
          setDrawOffer(message.by);
          break;
        case "draw_declined":
          setDrawOffer(null);
          setNotice(drawDeclined);
          break;
        case "opponent_connection":
          setAway(message.connected ? null : message.forfeitAt);
          break;
        case "payment_update":
          setPayment(message.status);
          void queryClient.invalidateQueries({ queryKey: ["wallet"] });
          void queryClient.invalidateQueries({ queryKey: ["bounties"] });
          break;
        case "error":
          setNotice(message.message);
          break;
        case "clock":
          setLive((current) =>
            current ? { game: { ...current.game, clock: message.clock }, at: Date.now() } : current,
          );
          break;
        case "report_received":
          setReported(true);
          setConfirmReport(false);
          break;
        case "result":
          break;
      }
    });
    const offStatus = gameSocket.onStatus(setStatus);
    gameSocket.send({ type: "join", gameId: id });
    return () => {
      unsubscribe();
      offStatus();
      gameSocket.leave(id);
    };
  }, [id, queryClient, drawDeclined]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 3000);
    return () => clearTimeout(timer);
  }, [notice]);

  const bounty = useBounty(game?.bountyId ?? "");
  const finished = game?.status === "finished";
  const now = useNow(!!game && !finished);

  const rematch = useMutation({
    mutationFn: () =>
      api("createBounty", {
        body: {
          gameId: game!.gameId,
          amount: bounty.data!.amount,
          mode: "friend",
          clock: bounty.data!.clock,
        },
      }),
    onSuccess: ({ bounty: created }) => navigate(`/b/${created.id}`),
  });

  if (!game) {
    return initial.error ? (
      <ErrorNote error={initial.error} />
    ) : (
      <Spinner className="size-6 text-ink-400" />
    );
  }

  const info = m.common.games[game.gameId];
  const me = game.yourSeat;
  const Board = BOARDS[game.gameId];
  const elapsed = now - receivedAt;
  const clockOf = (seat: Seat) =>
    game.clock.running.includes(seat) && !finished
      ? game.clock.remainingMs[seat] - elapsed
      : game.clock.remainingMs[seat];
  const myTurn =
    me !== null &&
    game.status === "active" &&
    (game.turn === me || (game.turn === null && game.clock.running.includes(me)));
  const order: Seat[] = me === 1 ? [0, 1] : [1, 0]; // opponent on top, me at the bottom
  const amount = bounty.data?.amount ?? "0";
  const amChallenger = bounty.data?.challengerSeat === me;
  const finalPayment =
    payment ??
    (bounty.data && ["paid", "released", "finished"].includes(bounty.data.status)
      ? bounty.data.status
      : null);

  const send = (move: unknown) =>
    gameSocket.send({ type: "move", gameId: id, moveId: crypto.randomUUID(), move });

  const playerBar = (seat: Seat) => {
    const player = game.players[seat];
    const running = game.clock.running.includes(seat) && !finished;
    const ms = clockOf(seat);
    return (
      <div
        className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 ${running ? "border-mint/40 bg-mint/[0.05]" : "border-white/[0.07] bg-ink-850"}`}
      >
        <Avatar name={player.user.displayName} id={player.user.id} size={32} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink-50">
            {seat === me ? m.play.player.you : player.user.displayName}
            {!player.connected && (
              <span className="ml-2 text-xs font-normal text-ink-100">{m.play.player.away}</span>
            )}
          </p>
          <p className="text-xs text-ink-500">
            {seat === 0 ? m.play.player.movesFirst : m.play.player.second}
          </p>
        </div>
        <span
          className={`rounded-md px-2.5 py-1 font-mono text-lg tabular-nums ${running ? (ms < 20_000 ? "bg-danger/20 text-danger" : "bg-mint text-ink-950") : "bg-ink-800 text-ink-300"}`}
        >
          {fmtClock(ms)}
        </span>
      </div>
    );
  };

  const result = game.outcome ? outcomeText(m, game.outcome, me) : null;
  const iWon = game.outcome?.kind === "win" && game.outcome.winner === me;

  return (
    <div className="mx-auto max-w-lg space-y-3">
      <div className="flex items-center justify-between">
        <Link href="/" className="text-sm text-ink-400 hover:text-ink-50">
          {m.play.backToGamesLink}
        </Link>
        <p className="text-sm text-ink-300">
          {info.name} · <Amount shannons={amount} className="text-ink-50" />
        </p>
      </div>

      {status !== "open" && !finished && (
        <p className="rounded-md bg-white/[0.06] px-3 py-2 text-center text-sm text-ink-100">
          {m.play.reconnecting}
        </p>
      )}
      {away !== null && !finished && (
        <p className="rounded-md bg-white/[0.06] px-3 py-2 text-center text-sm text-ink-100">
          {m.play.opponentLeft(Math.max(0, Math.ceil((away - now) / 1000)))}
        </p>
      )}

      {playerBar(order[0]!)}

      <div className="relative" data-testid="board">
        {game.status === "waiting" && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-xl bg-ink-950/85 text-center">
            <Spinner className="size-6 text-mint" />
            <p className="text-ink-200">{m.play.waitingForPlayers}</p>
          </div>
        )}
        <Board
          view={game.view}
          seat={me}
          myTurn={myTurn}
          active={game.status === "active"}
          onMove={send}
        />
      </div>

      {playerBar(order[1]!)}

      {notice && (
        <p className="rounded-md bg-danger/10 px-3 py-2 text-center text-sm text-danger">
          {notice}
        </p>
      )}

      {me !== null && game.status === "active" && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <p className="text-sm text-ink-400">
            {myTurn ? <span className="text-mint">{m.play.yourMove}</span> : m.play.opponentsMove}
          </p>
          <div className="flex gap-2">
            {drawOffer !== null && drawOffer !== me ? (
              <>
                <Button
                  onClick={() =>
                    gameSocket.send({ type: "respond_draw", gameId: id, accept: true })
                  }
                >
                  {m.play.acceptDraw}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() =>
                    gameSocket.send({ type: "respond_draw", gameId: id, accept: false })
                  }
                >
                  {m.play.declineDraw}
                </Button>
              </>
            ) : (
              <Button
                variant="ghost"
                disabled={drawOffer === me}
                onClick={() => gameSocket.send({ type: "offer_draw", gameId: id })}
              >
                {drawOffer === me ? m.play.drawOffered : m.play.offerDraw}
              </Button>
            )}
            {confirmResign ? (
              <Button
                variant="secondary"
                onClick={() => gameSocket.send({ type: "resign", gameId: id })}
              >
                {m.play.confirmResign}
              </Button>
            ) : (
              <Button variant="ghost" onClick={() => setConfirmResign(true)}>
                {m.play.resign}
              </Button>
            )}
          </div>
          {amount !== "0" && (
            <div className="w-full text-right">
              {reported ? (
                <p className="text-xs text-ink-400">{m.play.report.reported}</p>
              ) : confirmReport ? (
                <p className="text-sm text-ink-300">
                  {m.play.report.confirmPrompt}{" "}
                  <button
                    className="font-semibold text-danger underline-offset-4 hover:underline"
                    onClick={() => gameSocket.send({ type: "report", gameId: id })}
                  >
                    {m.play.report.confirm}
                  </button>{" "}
                  ·{" "}
                  <button className="text-ink-400" onClick={() => setConfirmReport(false)}>
                    {m.play.report.keepPlaying}
                  </button>
                </p>
              ) : (
                <button
                  className="text-xs text-ink-500 underline-offset-4 hover:text-ink-300 hover:underline"
                  onClick={() => setConfirmReport(true)}
                >
                  {m.play.report.reportPlayer}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {result && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-4 backdrop-blur-sm sm:items-center">
          <div className="animate-rise surface w-full max-w-sm p-7 text-center">
            <p className="eyebrow text-mint">{info.name}</p>
            <h2 className={`mt-3 text-5xl ${iWon ? "text-mint" : "text-ink-50"}`}>
              {result.title}
            </h2>
            {result.detail && <p className="mt-2 text-ink-400 capitalize">{result.detail}</p>}
            <div className="mt-5">
              <PaymentNote
                status={finalPayment}
                amount={amount}
                iWon={iWon}
                amChallenger={amChallenger}
              />
              {amount !== "0" && (finalPayment === "paid" || finalPayment === "released") && (
                <Link
                  href={`/b/${game.bountyId}`}
                  className="mt-2 inline-block text-sm text-ink-400 underline-offset-4 hover:text-ink-50 hover:underline"
                >
                  {m.play.result.seeReceipt}
                </Link>
              )}
            </div>
            <div className="mt-7 flex flex-col gap-2">
              {amChallenger && (
                <Button
                  size="lg"
                  onClick={() => rematch.mutate()}
                  disabled={rematch.isPending || !bounty.data}
                >
                  {m.play.result.rematch}
                </Button>
              )}
              <Button variant="secondary" size="lg" onClick={() => navigate("/")}>
                {m.play.result.backToGames}
              </Button>
            </div>
            <div className="mt-3">
              <ErrorNote error={rematch.error} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
