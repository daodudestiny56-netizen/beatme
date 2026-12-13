/**
 * Replays a phone-mode game from its signed Nostr events. Both phones and the referee run this
 * same function on the same events, so they agree on the position, the clocks and the result.
 *
 * Trust comes from the signatures and the chain: a move counts only if it is signed by the
 * player whose turn it is and names the previous move's event id, so nobody can forge, reorder
 * or rewrite moves. Anything that fails a check is ignored, never trusted.
 */
import { playMove, type AnyGameModule } from "@beatme/engine";
import { getGameModule } from "@beatme/games";
import { MAX_GAME_MS, type GameOutcome, type Seat } from "@beatme/shared";
import type { Event } from "nostr-tools/core";
import { verifyEvent } from "nostr-tools/pure";

import {
  gameIdOf,
  parseChallenge,
  parseGameEvent,
  recipientOf,
  type Challenge,
  type GameEvent,
} from "./events.js";

export type GameStatus =
  /** Waiting for the opponent to accept. */
  | "pending"
  | "declined"
  /** Accepted; the bounty is being locked (paid games only). */
  | "locking"
  | "active"
  | "finished";

export interface ReplayedMove {
  id: string;
  seat: Seat;
  move: unknown;
  /** Unix seconds, from the signed event. */
  at: number;
}

export interface Replay {
  gameId: string;
  terms: Challenge;
  challenger: string;
  opponent: string;
  challengerSeat: Seat;
  opponentSeat: Seat;
  /** Seat 0 and seat 1 pubkeys. */
  seats: [string, string];
  status: GameStatus;
  module: AnyGameModule;
  state: unknown;
  moves: ReplayedMove[];
  /** The event id the next move must name as `prev`. */
  tip: string;
  /** Each seat's time left, as of `clockAt`. */
  remainingMs: [number, number];
  /** Unix seconds the clocks were last charged at (the last move, or the start). */
  clockAt: number;
  /** When the clocks started (unix seconds), once the game is active. */
  startedAt: number | null;
  toMove: Seat[];
  outcome: GameOutcome | null;
  /** The opponent's hold invoice, once posted. */
  invoice: { invoice: string; paymentHash: string } | null;
  /** An open draw offer: the offering seat and the offer's event id. */
  drawOffer: { seat: Seat; id: string } | null;
  acceptName: string | null;
}

interface Signed {
  event: Event;
  body: GameEvent;
}

const other = (seat: Seat): Seat => (seat === 0 ? 1 : 0);

/**
 * Checks the id and signature from scratch. nostr-tools caches a "verified" mark on the event
 * object, and a copied object carries the mark along, so always verify a fresh plain copy.
 */
const verified = ({ id, pubkey, created_at, kind, tags, content, sig }: Event): boolean =>
  verifyEvent({ id, pubkey, created_at, kind, tags, content, sig });

/**
 * `challenge` is the game's first event (its id is the game id); `events` is everything else
 * seen for the game, in any order, duplicates and junk included. Pass `now` (unix seconds) to
 * also decide a timeout for a player who has stopped moving.
 */
export function replayGame(
  challenge: Event,
  events: readonly Event[],
  now?: number,
): Replay | null {
  if (!verified(challenge)) return null;
  const terms = parseChallenge(challenge);
  const opponent = recipientOf(challenge);
  if (!terms || !opponent || opponent === challenge.pubkey) return null;

  const gameId = challenge.id;
  const challenger = challenge.pubkey;
  const challengerSeat = terms.challengerSeat;
  const opponentSeat = other(challengerSeat);
  const seats: [string, string] =
    challengerSeat === 0 ? [challenger, opponent] : [opponent, challenger];
  const seatOf = (pubkey: string): Seat | null =>
    pubkey === seats[0] ? 0 : pubkey === seats[1] ? 1 : null;
  const module = getGameModule(terms.game);

  // Keep only well-formed, correctly signed events from the two players, for this game.
  const seen = new Set<string>();
  const signed: Signed[] = [];
  for (const event of events) {
    if (seen.has(event.id) || gameIdOf(event) !== gameId) continue;
    seen.add(event.id);
    if (seatOf(event.pubkey) === null || !verified(event)) continue;
    const body = parseGameEvent(event);
    if (body) signed.push({ event, body });
  }
  const byOpponent = (type: GameEvent["type"]) =>
    signed
      .filter((s) => s.event.pubkey === opponent && s.body.type === type)
      .sort((a, b) => a.event.created_at - b.event.created_at)[0];

  const paid = BigInt(terms.amount) > 0n;
  const accept = byOpponent("accept");
  const invoiceEvent = byOpponent("invoice");
  const invoice =
    invoiceEvent?.body.type === "invoice"
      ? { invoice: invoiceEvent.body.invoice, paymentHash: invoiceEvent.body.paymentHash }
      : null;
  const startEvent = paid ? byOpponent("locked") : accept;

  const initial = terms.clock.initialMs;
  const replay: Replay = {
    gameId,
    terms,
    challenger,
    opponent,
    challengerSeat,
    opponentSeat,
    seats,
    status: "pending",
    module,
    state: module.init(gameId),
    moves: [],
    tip: gameId,
    remainingMs: [initial, initial],
    clockAt: challenge.created_at,
    startedAt: null,
    toMove: [],
    outcome: null,
    invoice,
    drawOffer: null,
    acceptName: accept?.body.type === "accept" ? accept.body.name : null,
  };

  if (!accept) {
    replay.status = byOpponent("decline") ? "declined" : "pending";
    return replay;
  }
  if (!startEvent) {
    replay.status = "locking";
    return replay;
  }

  const startedAt = Math.max(startEvent.event.created_at, challenge.created_at);
  replay.startedAt = startedAt;
  replay.clockAt = startedAt;
  replay.status = "active";
  const deadline = startedAt + MAX_GAME_MS / 1000;

  // Walk the move chain from the game id. A player who signs two different moves on the same
  // position has only themselves to blame: the branch the other player answered wins, else the
  // earliest-signed one.
  const moves = signed.filter((s) => s.body.type === "move");
  const nextFrom = (tip: string, ply: number) => {
    const candidates = moves.filter(
      (s) => s.body.type === "move" && s.body.prev === tip && s.body.ply === ply,
    );
    if (candidates.length <= 1) return candidates[0];
    const answered = candidates.find((c) =>
      moves.some((s) => s.body.type === "move" && s.body.prev === c.event.id),
    );
    return (
      answered ??
      candidates.sort(
        (a, b) => a.event.created_at - b.event.created_at || (a.event.id < b.event.id ? -1 : 1),
      )[0]
    );
  };

  // Resignations and accepted draws, by time: whichever ends the game first counts.
  const enders: { at: number; outcome: GameOutcome }[] = [];
  for (const s of signed) {
    const seat = seatOf(s.event.pubkey)!;
    if (s.body.type === "resign") {
      enders.push({
        at: Math.max(s.event.created_at, startedAt),
        outcome: { kind: "win", winner: other(seat), reason: "resign" },
      });
    }
    if (s.body.type === "draw_accept") {
      const offerId = s.body.offer;
      const offer = signed.find(
        (o) =>
          o.event.id === offerId &&
          o.body.type === "draw_offer" &&
          seatOf(o.event.pubkey) === other(seat),
      );
      if (offer) {
        enders.push({
          at: Math.max(s.event.created_at, startedAt),
          outcome: { kind: "draw", reason: "agreement" },
        });
      }
    }
  }
  enders.sort((a, b) => a.at - b.at);
  const firstEnder = enders[0];

  const finish = (outcome: GameOutcome) => {
    replay.outcome = outcome;
    replay.status = "finished";
    replay.toMove = [];
  };

  for (let ply = 0; ; ply++) {
    const next = nextFrom(replay.tip, ply);
    if (next?.body.type !== "move") break;
    const seat = seatOf(next.event.pubkey)!;
    // A signed time before the last move counts as no thinking time at all.
    const at = Math.max(next.event.created_at, replay.clockAt);
    if (firstEnder && firstEnder.at < at) break;
    if (at > deadline) break;
    const toMove = module.toMove(replay.state);
    if (!toMove.includes(seat)) break;

    const spent = (at - replay.clockAt) * 1000;
    if (spent > replay.remainingMs[seat]) {
      // Moved after their flag fell: the move doesn't count, and they lost on time.
      replay.clockAt += Math.ceil(replay.remainingMs[seat] / 1000);
      replay.remainingMs[seat] = 0;
      finish({ kind: "win", winner: other(seat), reason: "timeout" });
      return replay;
    }
    const played = playMove(module, replay.state, next.body.move, seat);
    if (!played.ok) break;

    replay.state = played.state;
    replay.remainingMs[seat] = replay.remainingMs[seat] - spent + terms.clock.incrementMs;
    replay.clockAt = at;
    replay.tip = next.event.id;
    replay.moves.push({ id: next.event.id, seat, move: played.move, at });

    const rules = module.result(replay.state);
    if (rules.status === "win") {
      finish({
        kind: "win",
        winner: rules.winner,
        reason: "rules",
        ...(rules.detail ? { detail: rules.detail } : {}),
      });
      return replay;
    }
    if (rules.status === "draw") {
      finish({ kind: "draw", reason: "rules", ...(rules.detail ? { detail: rules.detail } : {}) });
      return replay;
    }
  }

  if (firstEnder) {
    finish(firstEnder.outcome);
    return replay;
  }

  replay.toMove = module.toMove(replay.state);
  const offer = signed
    .filter((s) => s.body.type === "draw_offer" && s.body.ply === replay.moves.length)
    .sort((a, b) => b.event.created_at - a.event.created_at)[0];
  replay.drawOffer = offer ? { seat: seatOf(offer.event.pubkey)!, id: offer.event.id } : null;

  if (now !== undefined) {
    if (now >= deadline) {
      finish({ kind: "draw", reason: "rules", detail: "time limit reached" });
      return replay;
    }
    const elapsed = (now - replay.clockAt) * 1000;
    const flagged = replay.toMove.find((seat) => replay.remainingMs[seat] - elapsed <= 0);
    if (flagged !== undefined) {
      finish({ kind: "win", winner: other(flagged), reason: "timeout" });
      return replay;
    }
  }
  return replay;
}

/** Each seat's time left at `nowMs`, counting down the seat to move. For the clocks on screen. */
export function liveClocks(replay: Replay, nowMs: number): [number, number] {
  const live: [number, number] = [...replay.remainingMs];
  if (replay.status !== "active") return live;
  const elapsed = Math.max(0, nowMs - replay.clockAt * 1000);
  for (const seat of replay.toMove) live[seat] = Math.max(0, live[seat] - elapsed);
  return live;
}

/** The referee's rule: the preimage is released only for a win by the invoice's owner. */
export const opponentWon = (replay: Replay): boolean =>
  replay.outcome?.kind === "win" && replay.outcome.winner === replay.opponentSeat;
