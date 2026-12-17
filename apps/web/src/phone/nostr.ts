/**
 * The phone's Nostr side: its identity, "I'm here" presence, the players it can see, and every
 * game event addressed to it or sent by it. Everything goes over public relays; nothing is
 * BeatMe's.
 */
import {
  APP_TAG,
  GAME_KIND,
  encodeGeohash,
  PRESENCE_KIND,
  gameIdOf,
  nearbyCells,
  parseChallenge,
  parsePresence,
  presenceEvent,
  type Presence,
} from "@beatme/p2p";
import type { Event, EventTemplate } from "nostr-tools/core";
import { SimplePool } from "nostr-tools/pool";
import { finalizeEvent, generateSecretKey, getPublicKey } from "nostr-tools/pure";

import { RELAYS } from "./config.js";

const KEY = "beatme.phone.nostr";
const NAME = "beatme.phone.name";
/** Presence is re-announced this often, and a player unseen for 3 rounds drops off the list. */
const PRESENCE_EVERY_MS = 25_000;
const PRESENCE_TTL_MS = 80_000;
/** Games older than this aren't loaded again. */
const HISTORY_SECONDS = 6 * 60 * 60;

const hexOf = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const bytesOf = (hex: string) =>
  new Uint8Array((hex.match(/../g) ?? []).map((b) => parseInt(b, 16)));

function loadKey(): Uint8Array {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved && /^[0-9a-f]{64}$/.test(saved)) return bytesOf(saved);
  } catch {
    // fall through: a fresh key for this session
  }
  const sk = generateSecretKey();
  try {
    localStorage.setItem(KEY, hexOf(sk));
  } catch {
    // private mode: the identity lasts until the tab closes
  }
  return sk;
}

const secretKey = loadKey();
export const myPubkey = getPublicKey(secretKey);

/** Signs a short-lived request for the testnet cosmetic shop without publishing it to relays. */
export function signStoreAuth(content: Record<string, string>): Event {
  return finalizeEvent(
    {
      kind: 1,
      created_at: Math.floor(Date.now() / 1_000),
      tags: [["t", "beatme-store"]],
      content: JSON.stringify(content),
    },
    secretKey,
  );
}

/** Signs a one-time testnet funding request without publishing it to relays. */
export function signPhoneFaucetClaim(address: string): Event {
  return finalizeEvent(
    {
      kind: 1,
      created_at: Math.floor(Date.now() / 1_000),
      tags: [["t", "beatme-phone-faucet"]],
      content: JSON.stringify({
        domain: "beatme-phone-faucet",
        action: "claim",
        address,
        nonce: crypto.randomUUID(),
      }),
    },
    secretKey,
  );
}

export interface SeenPlayer extends Presence {
  pubkey: string;
  seenAt: number;
  /** In this phone's ~5 km cell or one of the 8 around it. */
  nearby: boolean;
}

export interface GameThread {
  challenge: Event;
  events: Event[];
}

export interface NostrSnapshot {
  name: string;
  connected: boolean;
  /** This phone's ~5 km cell, once the player shares their location. */
  cell: string | null;
  location: "off" | "asking" | "on" | "denied" | "unavailable";
  players: SeenPlayer[];
  games: Record<string, GameThread>;
}

const defaultName = () => `Player ${myPubkey.slice(0, 4).toUpperCase()}`;
let snapshot: NostrSnapshot = {
  name: (() => {
    try {
      return localStorage.getItem(NAME) ?? defaultName();
    } catch {
      return defaultName();
    }
  })(),
  connected: false,
  cell: null,
  location: "off",
  players: [],
  games: {},
};
const listeners = new Set<() => void>();
const set = (patch: Partial<NostrSnapshot>) => {
  snapshot = { ...snapshot, ...patch };
  for (const listener of listeners) listener();
};

export const nostrStore = {
  get: () => snapshot,
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};

const pool = new SimplePool({ enablePing: true, enableReconnect: true });
const seen = new Map<string, { presence: Presence; seenAt: number; cells: string[] }>();
/** What this phone announces, besides its name. */
let announce: Omit<Presence, "type" | "name"> | null = null;
let mainSubscriptions: { close: (reason?: string) => void }[] = [];
let startedAt = 0;

function rebuildPlayers() {
  const now = Date.now();
  const near = snapshot.cell ? new Set(nearbyCells(snapshot.cell)) : null;
  const players: SeenPlayer[] = [];
  for (const [pubkey, entry] of seen) {
    // Keep the last-known list during a relay or network outage. Expiry resumes once
    // connectivity returns, so reconnecting does not immediately make every player disappear.
    if (snapshot.connected && now - entry.seenAt > PRESENCE_TTL_MS) {
      seen.delete(pubkey);
      continue;
    }
    players.push({
      ...entry.presence,
      pubkey,
      seenAt: entry.seenAt,
      nearby: near !== null && entry.cells.some((c) => near.has(c)),
    });
  }
  players.sort((a, b) => Number(b.nearby) - Number(a.nearby) || b.seenAt - a.seenAt);
  set({ players });
}

function onGameEvent(event: Event) {
  const games = snapshot.games;
  const challenge = parseChallenge(event);
  if (challenge) {
    const thread = games[event.id];
    if (thread) return;
    const events = pending.get(event.id) ?? [];
    pending.delete(event.id);
    set({ games: { ...games, [event.id]: { challenge: event, events } } });
    return;
  }
  const gameId = gameIdOf(event);
  if (!gameId) return;
  const thread = games[gameId];
  if (thread?.events.some((e) => e.id === event.id)) return;
  if (!thread) {
    // An event for a game whose challenge we haven't seen yet: fetch it.
    pending.set(gameId, [...(pending.get(gameId) ?? []), event]);
    void fetchChallenge(gameId);
    return;
  }
  set({ games: { ...games, [gameId]: { ...thread, events: [...thread.events, event] } } });
}

const pending = new Map<string, Event[]>();
const challengeFetches = new Set<string>();
async function fetchChallenge(gameId: string) {
  if (challengeFetches.has(gameId)) return;
  challengeFetches.add(gameId);
  try {
    const [challenge] = await pool.querySync(RELAYS, { ids: [gameId] }, { maxWait: 5_000 });
    if (!challenge || !parseChallenge(challenge)) return;
    onGameEvent(challenge);
  } finally {
    challengeFetches.delete(gameId);
  }
}

/** Signs and publishes; resolves once at least one relay has it. */
export async function publish(template: EventTemplate): Promise<Event> {
  const event = finalizeEvent(template, secretKey);
  try {
    await Promise.any(pool.publish(RELAYS, event));
  } catch {
    // Retry the same signed event so a delayed acknowledgement cannot duplicate a move.
    await new Promise((resolve) => setTimeout(resolve, 500));
    try {
      await Promise.any(pool.publish(RELAYS, event));
    } catch {
      throw new Error("No game relay confirmed delivery. Check your connection and try again.");
    }
  }
  if (template.kind === GAME_KIND) onGameEvent(event);
  return event;
}

let started = false;
/** Connects to the relays: presence of everyone online, and every game this phone is in. */
function relayConnected(): boolean {
  return [...pool.listConnectionStatus().values()].some((connected) => connected);
}

function openMainSubscriptions(): void {
  for (const sub of mainSubscriptions) sub.close("resync");
  mainSubscriptions = [];

  const since = startedAt ? startedAt - HISTORY_SECONDS : Math.floor(Date.now() / 1000) - 60;
  mainSubscriptions.push(
    pool.subscribe(
      RELAYS,
      { kinds: [PRESENCE_KIND], "#t": [APP_TAG[1]], since: since - 60 },
      {
        onevent(event) {
          if (event.pubkey === myPubkey) return;
          const presence = parsePresence(event);
          if (!presence) return;
          const cells = event.tags.filter((t) => t[0] === "g").map((t) => t[1]!);
          seen.set(event.pubkey, { presence, seenAt: Date.now(), cells });
          rebuildPlayers();
        },
        oneose: () => set({ connected: relayConnected() }),
        onclose: () => set({ connected: relayConnected() }),
      },
    ),
  );
  // Everything addressed to this phone, and everything it sent (its challenges and moves).
  mainSubscriptions.push(
    pool.subscribe(
      RELAYS,
      { kinds: [GAME_KIND], "#p": [myPubkey], since },
      { onevent: onGameEvent, onclose: () => set({ connected: relayConnected() }) },
    ),
  );
  mainSubscriptions.push(
    pool.subscribe(
      RELAYS,
      { kinds: [GAME_KIND], authors: [myPubkey], since },
      { onevent: onGameEvent, onclose: () => set({ connected: relayConnected() }) },
    ),
  );
  set({ connected: relayConnected() });
}

function resync(): void {
  openMainSubscriptions();
  void announcePresence();
  for (const gameId of pending.keys()) void fetchChallenge(gameId);
}

export function startNostr(): void {
  if (started) return;
  started = true;
  startedAt = Math.floor(Date.now() / 1000);
  openMainSubscriptions();
  setInterval(() => {
    const connected = relayConnected();
    set({ connected });
    rebuildPlayers();
    void announcePresence();
  }, PRESENCE_EVERY_MS);
  addEventListener("online", resync);
  addEventListener("offline", () => set({ connected: false }));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") resync();
  });
}

/** Watches one game's events, including ones not addressed to this phone (a spectator). */
export function watchGame(gameId: string): () => void {
  const sub = pool.subscribe(
    RELAYS,
    { kinds: [GAME_KIND], "#e": [gameId] },
    { onevent: onGameEvent },
  );
  return () => sub.close();
}

export function setAnnounce(next: Omit<Presence, "type" | "name"> | null): void {
  const changed =
    JSON.stringify(next, (_, v: unknown) => (typeof v === "bigint" ? String(v) : v)) !==
    JSON.stringify(announce, (_, v: unknown) => (typeof v === "bigint" ? String(v) : v));
  announce = next;
  if (changed) void announcePresence();
}

async function announcePresence() {
  if (!announce) return;
  try {
    await publish(presenceEvent({ ...announce, name: snapshot.name }, snapshot.cell));
  } catch {
    // relays unreachable: the next round tries again
  }
}

export function setName(name: string): void {
  try {
    localStorage.setItem(NAME, name);
  } catch {
    // kept for this session only
  }
  set({ name });
  void announcePresence();
}

/**
 * Asks for the phone's location once and keeps only its ~5 km cell. The position itself never
 * leaves this function.
 */
export function shareLocation(): void {
  if (!("geolocation" in navigator)) {
    set({ location: "unavailable" });
    return;
  }
  set({ location: "asking" });
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      set({ location: "on", cell: encodeGeohash(coords.latitude, coords.longitude) });
      rebuildPlayers();
      void announcePresence();
    },
    (error) => set({ location: error.code === error.PERMISSION_DENIED ? "denied" : "unavailable" }),
    { enableHighAccuracy: false, maximumAge: 10 * 60_000, timeout: 20_000 },
  );
}

export function stopSharingLocation(): void {
  set({ location: "off", cell: null });
  rebuildPlayers();
  void announcePresence();
}
