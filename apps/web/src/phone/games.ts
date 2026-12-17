/**
 * Playing phone-mode games: the actions a player takes, and the runner that moves the money for
 * every game this phone is in (not just the one on screen).
 *
 *   opponent:   accept -> ask the referee for the hash -> hold invoice -> "locked" once held
 *               ... game ... -> won: claim the preimage and settle / otherwise: cancel
 *   challenger: pay the opponent's hold invoice as soon as it appears
 *
 * Every step is idempotent: the runner can re-run after a reload and picks up where it left off.
 */
import {
  challengeEvent,
  gameEvent,
  opponentWon,
  replayGame,
  type Challenge,
  type GameEvent,
  type Replay,
} from "@beatme/p2p";
import type { TimeControl } from "@beatme/shared";

import { REFEREE_URL } from "./config.js";
import {
  cancelInvoice,
  createHoldInvoice,
  invoiceStatus,
  nodeStore,
  payInvoice,
  paymentStatus,
  settleInvoice,
} from "./node.js";
import { myPubkey, nostrStore, publish, type GameThread } from "./nostr.js";

const DONE_KEY = "beatme.phone.done";
type Step = "invoice" | "locked" | "paid" | "result";

function loadDone(): Record<string, Step[]> {
  try {
    return JSON.parse(localStorage.getItem(DONE_KEY) ?? "{}") as Record<string, Step[]>;
  } catch {
    return {};
  }
}
const done = loadDone();
const isDone = (gameId: string, step: Step) => done[gameId]?.includes(step) ?? false;
function markDone(gameId: string, step: Step) {
  done[gameId] = [...(done[gameId] ?? []), step];
  try {
    localStorage.setItem(DONE_KEY, JSON.stringify(done));
  } catch {
    // kept in memory for this session
  }
  notify();
}

/** What happened to the money, as this phone sees it. */
export type MoneyState =
  | "free"
  | "waiting"
  | "invoicing"
  | "paying"
  | "locked"
  | "settling"
  | "paid"
  | "returned"
  | "stuck";

export interface PhoneGame {
  replay: Replay;
  thread: GameThread;
  mySeat: 0 | 1 | null;
  amChallenger: boolean;
  money: MoneyState;
  /** The latest problem moving the money, shown to the player. */
  problem: string | null;
}

const problems = new Map<string, string>();
const listeners = new Set<() => void>();
let version = 0;
function notify() {
  version++;
  for (const listener of listeners) listener();
}
export const gamesStore = {
  get: () => version,
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};

const nowSeconds = () => Math.floor(Date.now() / 1000);
const otherPlayer = (r: Replay) => (r.challenger === myPubkey ? r.opponent : r.challenger);

function resultOf(thread: GameThread): Extract<GameEvent, { type: "result" }> | null {
  for (const event of thread.events) {
    if (event.pubkey !== thread.challenge.tags.find((t) => t[0] === "p")?.[1]) continue;
    try {
      const body = JSON.parse(event.content) as GameEvent;
      if (body.type === "result") return body;
    } catch {
      // not ours
    }
  }
  return null;
}

function moneyOf(r: Replay, thread: GameThread): MoneyState {
  if (BigInt(r.terms.amount) === 0n) return "free";
  const result = resultOf(thread);
  if (result?.payment === "settled") return "paid";
  if (result?.payment === "cancelled") return "returned";
  if (r.status === "pending" || r.status === "declined") return "waiting";
  if (r.status === "locking") return r.invoice ? "paying" : "invoicing";
  if (r.status === "finished") return "settling";
  return "locked";
}

/** A challenge nobody answers in this long drops out of the incoming list. */
export const CHALLENGE_TTL_SECONDS = 15 * 60;

/** A challenge still waiting for this phone's answer. */
export const isIncoming = (g: PhoneGame, now = nowSeconds()): boolean =>
  !g.amChallenger &&
  g.replay.status === "pending" &&
  now - g.thread.challenge.created_at < CHALLENGE_TTL_SECONDS;

/** Every game this phone is in, newest first, replayed now. */
export function myGames(): PhoneGame[] {
  const now = nowSeconds();
  const list: PhoneGame[] = [];
  for (const thread of Object.values(nostrStore.get().games)) {
    const replay = replayGame(thread.challenge, thread.events, now);
    if (!replay || (replay.challenger !== myPubkey && replay.opponent !== myPubkey)) continue;
    const mySeat = replay.seats[0] === myPubkey ? 0 : replay.seats[1] === myPubkey ? 1 : null;
    list.push({
      replay,
      thread,
      mySeat,
      amChallenger: replay.challenger === myPubkey,
      money: moneyOf(replay, thread),
      problem: problems.get(replay.gameId) ?? null,
    });
  }
  return list.sort((a, b) => b.thread.challenge.created_at - a.thread.challenge.created_at);
}

// --- Actions ------------------------------------------------------------------------------------

export async function sendChallenge(
  opponent: string,
  terms: { game: Challenge["game"]; clock: TimeControl; amount: string },
): Promise<string> {
  const event = await publish(
    challengeEvent(
      {
        ...terms,
        challengerSeat: Math.random() < 0.5 ? 0 : 1,
        referee: REFEREE_URL,
        name: nostrStore.get().name,
      },
      opponent,
    ),
  );
  return event.id;
}

const send = (r: Replay, body: GameEvent) => publish(gameEvent(r.gameId, body, otherPlayer(r)));

export const acceptChallenge = (r: Replay) =>
  send(r, { type: "accept", name: nostrStore.get().name });
export const declineChallenge = (r: Replay) => send(r, { type: "decline" });
export const playMove = (r: Replay, move: unknown) =>
  send(r, { type: "move", ply: r.moves.length, prev: r.tip, move });
export const resign = (r: Replay) => send(r, { type: "resign" });
export const offerDraw = (r: Replay) => send(r, { type: "draw_offer", ply: r.moves.length });
export const acceptDraw = (r: Replay) =>
  r.drawOffer ? send(r, { type: "draw_accept", offer: r.drawOffer.id }) : Promise.resolve();

// --- The runner ---------------------------------------------------------------------------------

const inFlight = new Set<string>();

async function once(key: string, task: () => Promise<void>) {
  if (inFlight.has(key)) return;
  inFlight.add(key);
  try {
    await task();
    problems.delete(key.split(":")[0]!);
  } catch (error) {
    problems.set(key.split(":")[0]!, error instanceof Error ? error.message : String(error));
    notify();
  } finally {
    inFlight.delete(key);
  }
}

async function refereeHash(gameId: string): Promise<string> {
  const res = await fetch(`${REFEREE_URL}/hash/${gameId}`);
  if (!res.ok) throw new Error("The referee isn't reachable. Retrying…");
  return ((await res.json()) as { paymentHash: string }).paymentHash;
}

async function step(game: PhoneGame) {
  const { replay: r, thread } = game;
  const id = r.gameId;
  const amount = BigInt(r.terms.amount);
  if (amount === 0n) return;
  const node = nodeStore.get();
  if (node.phase !== "running") return;

  if (!game.amChallenger) {
    // Opponent: owns the hold invoice.
    if (r.status === "locking" && !r.invoice && !isDone(id, "invoice")) {
      await once(`${id}:invoice`, async () => {
        const paymentHash = await refereeHash(id);
        const invoice = await createHoldInvoice({
          amount,
          paymentHash,
          description: `BeatMe ${r.terms.game}: ${r.terms.name} vs ${nostrStore.get().name}`,
        });
        await send(r, { type: "invoice", invoice, paymentHash });
        markDone(id, "invoice");
      });
    }
    if (r.status === "locking" && r.invoice && !isDone(id, "locked")) {
      await once(`${id}:locked`, async () => {
        if ((await invoiceStatus(r.invoice!.paymentHash)) !== "Received") return;
        await send(r, { type: "locked" });
        markDone(id, "locked");
      });
    }
    if (r.status === "finished" && r.invoice && !isDone(id, "result") && !resultOf(thread)) {
      await once(`${id}:result`, async () => {
        const hash = r.invoice!.paymentHash;
        if (opponentWon(r)) {
          const res = await fetch(`${REFEREE_URL}/claim`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ challenge: thread.challenge, events: thread.events }),
          });
          if (!res.ok) throw new Error("The referee hasn't confirmed the win yet. Retrying…");
          const { preimage } = (await res.json()) as { preimage: string };
          await settleInvoice(hash, preimage);
          await send(r, { type: "result", payment: "settled", preimage });
        } else {
          const status = await invoiceStatus(hash);
          if (status === "Received") await cancelInvoice(hash);
          await send(r, { type: "result", payment: status === "Received" ? "cancelled" : "none" });
        }
        markDone(id, "result");
      });
    }
    return;
  }

  // Challenger: pays the opponent's hold invoice once.
  if (r.status === "locking" && r.invoice && !isDone(id, "paid")) {
    await once(`${id}:paid`, async () => {
      const status = await paymentStatus(r.invoice!.paymentHash).catch(() => null);
      if (status === null || status === "Failed") await payInvoice(r.invoice!.invoice, amount);
      markDone(id, "paid");
    });
  }
}

let running = false;
/** Starts the runner: every second, and whenever games or the node change. */
export function startRunner(): void {
  if (running) return;
  running = true;
  let queued = false;
  const tick = () => {
    if (queued) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      for (const game of myGames()) void step(game);
      notify();
    });
  };
  nostrStore.subscribe(tick);
  nodeStore.subscribe(tick);
  setInterval(tick, 1_000);
}
