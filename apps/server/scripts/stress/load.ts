/**
 * Load generator for scripts/stress/server.ts. Every virtual user does what the app does, with
 * its own IP (X-Forwarded-For) and session cookie:
 *
 * 1. Sign-up: a new CKB key signs the server's challenge (real secp256k1 signatures, verified by
 *    the server), gets a session and a hosted wallet, and confirms 18+.
 * 2. Browse: signed-in users load the games tab and wallet (me, wallet, open bounties, my
 *    bounties) as fast as the server answers.
 * 3. Play: pairs of users create a challenge, accept it, connect over WebSocket and play Connect
 *    Four to a win with a few seconds' thinking time per move. A share of the games carry a
 *    10 CKB bounty that is locked, settled or released by the real referee over the simulated
 *    Fiber network; every wallet is checked afterwards. All sockets stay open until every game
 *    has finished, so the peak is every player connected at once.
 *
 *   STRESS_USERS=100000 STRESS_PAIRS=2500 pnpm --filter @beatme/server stress:load
 */
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { performance } from "node:perf_hooks";

import { ccc } from "@ckb-ccc/core";
import WebSocket from "ws";

const BASE = process.env.STRESS_URL ?? "http://127.0.0.1:4100";
const USERS = Number(process.env.STRESS_USERS ?? 100_000);
const SIGNUP_CONCURRENCY = Number(process.env.STRESS_SIGNUP_CONCURRENCY ?? 64);
const BROWSE_SECONDS = Number(process.env.STRESS_BROWSE_SECONDS ?? 60);
const BROWSE_CONCURRENCY = Number(process.env.STRESS_BROWSE_CONCURRENCY ?? 256);
const PAIRS = Number(process.env.STRESS_PAIRS ?? 2_500);
const PAID_SHARE = Number(process.env.STRESS_PAID_SHARE ?? 0.2);
const RAMP_SECONDS = Number(process.env.STRESS_RAMP_SECONDS ?? 30);
const THINK_MS: [number, number] = [1_500, 4_000];
const CKB = 100_000_000n;
const BOUNTY = 10n * CKB;
const FAUCET = 100n * CKB;

// ---------------------------------------------------------------------------------------------
// Measurement
// ---------------------------------------------------------------------------------------------

const latencies = new Map<string, number[]>();
const failures = new Map<string, number>();
const metrics: Record<string, unknown>[] = [];
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function record(name: string, ms: number, ok: boolean, detail = "") {
  if (ok) {
    let list = latencies.get(name);
    if (!list) latencies.set(name, (list = []));
    list.push(ms);
  } else {
    const key = `${name} ${detail}`.trim();
    failures.set(key, (failures.get(key) ?? 0) + 1);
  }
}

function summarise(names: string[], seconds: number) {
  return names
    .filter((name) => latencies.has(name))
    .map((name) => {
      const list = latencies.get(name)!.sort((a, b) => a - b);
      const at = (q: number) =>
        Number(list[Math.min(list.length - 1, Math.floor(q * list.length))]!.toFixed(1));
      return {
        name,
        count: list.length,
        perSecond: Number((list.length / seconds).toFixed(1)),
        p50: at(0.5),
        p95: at(0.95),
        p99: at(0.99),
        max: Number(list.at(-1)!.toFixed(1)),
      };
    });
}

let sampling = true;
async function sampleServer(phase: () => string) {
  while (sampling) {
    try {
      const sample = (await (await fetch(`${BASE}/__stress/metrics`)).json()) as Record<
        string,
        unknown
      >;
      metrics.push({ phase: phase(), at: Date.now(), ...sample });
    } catch {
      // The server is busy or gone; the next sample will tell.
    }
    await sleep(2_000);
  }
}

// ---------------------------------------------------------------------------------------------
// HTTP as a given user
// ---------------------------------------------------------------------------------------------

interface User {
  index: number;
  ip: string;
  cookie: string;
}

class HttpError extends Error {
  constructor(
    readonly status: number,
    body: string,
  ) {
    super(`${status} ${body.slice(0, 200)}`);
  }
}

async function call<T = unknown>(
  name: string,
  method: "GET" | "POST",
  path: string,
  as: { ip: string; cookie?: string },
  body?: unknown,
): Promise<{ data: T; response: Response }> {
  const headers: Record<string, string> = { "x-forwarded-for": as.ip };
  if (as.cookie) headers.cookie = as.cookie;
  if (body !== undefined) headers["content-type"] = "application/json";
  const t0 = performance.now();
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, {
      method,
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch (error) {
    record(name, 0, false, "network");
    throw error;
  }
  const text = await response.text();
  record(name, performance.now() - t0, response.ok, String(response.status));
  if (!response.ok) throw new HttpError(response.status, text);
  return { data: (text ? JSON.parse(text) : null) as T, response };
}

const ipOf = (i: number) => `10.${(i >> 16) & 255}.${(i >> 8) & 255}.${i & 255}`;

/** Runs `task` for each item with at most `limit` in flight. */
async function pool<T>(items: Iterable<T>, limit: number, task: (item: T) => Promise<void>) {
  const iterator = items[Symbol.iterator]();
  await Promise.all(
    Array.from({ length: limit }, async () => {
      for (let next = iterator.next(); !next.done; next = iterator.next()) {
        await task(next.value).catch(() => undefined);
      }
    }),
  );
}

// ---------------------------------------------------------------------------------------------
// Phase 1: sign-up
// ---------------------------------------------------------------------------------------------

const client = new ccc.ClientPublicTestnet();
const users: User[] = [];

async function signUp(index: number) {
  const ip = ipOf(index);
  const signer = new ccc.SignerCkbPrivateKey(client, `0x${randomBytes(32).toString("hex")}`);
  const address = await signer.getRecommendedAddress();
  const t0 = performance.now();
  const { data: challenge } = await call<{ message: string }>(
    "auth.challenge",
    "POST",
    "/auth/challenge",
    { ip },
  );
  const signature = await signer.signMessage(challenge.message);
  const { response } = await call(
    "auth.signIn",
    "POST",
    "/auth/joyid",
    { ip },
    {
      address,
      message: challenge.message,
      signature: {
        signature: signature.signature,
        identity: signature.identity,
        signType: signature.signType,
      },
    },
  );
  const cookie = response.headers.getSetCookie()[0]!.split(";")[0]!;
  await call("me.confirmAge", "POST", "/me/age", { ip, cookie }, { confirmed: true });
  record("signUp.total", performance.now() - t0, true);
  users.push({ index, ip, cookie });
}

// ---------------------------------------------------------------------------------------------
// Phase 3: live games
// ---------------------------------------------------------------------------------------------

interface Snapshot {
  id: string;
  status: string;
  turn: number | null;
  yourSeat: number | null;
  moveCount: number;
  outcome: { kind: string; winner?: number } | null;
}

interface Seat {
  user: User;
  socket: WebSocket;
  done: Promise<Snapshot>;
}

const sockets: WebSocket[] = [];
let gamesFinished = 0;
let wrongOutcome = 0;

/** One player: joins, moves when it is their turn (seat 0 plays column 1, seat 1 column 2). */
function connect(user: User, gameId: string, paid: boolean): Seat {
  const t0 = performance.now();
  const socket = new WebSocket(`${BASE.replace(/^http/, "ws")}/ws`, {
    headers: { cookie: user.cookie, "x-forwarded-for": user.ip },
  });
  sockets.push(socket);
  let lastSent = -1;
  let sentAt = 0;
  let result: Snapshot | null = null;
  const done = new Promise<Snapshot>((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("game timed out")), 180_000);
    let paymentSeen = !paid;
    const finish = () => {
      if (result && paymentSeen) {
        clearTimeout(timeout);
        resolve(result);
      }
    };
    socket.on("open", () => {
      record("ws.connect", performance.now() - t0, true);
      socket.send(JSON.stringify({ type: "join", gameId }));
    });
    socket.on("error", (error) => {
      record("ws.connect", 0, false, error.message.slice(0, 40));
      clearTimeout(timeout);
      reject(error);
    });
    socket.on("message", (raw) => {
      const message = JSON.parse((raw as Buffer).toString("utf8")) as {
        type: string;
        game?: Snapshot;
        status?: string;
        reason?: string;
      };
      if (message.type === "move_rejected" || message.type === "error") {
        record("ws.move", 0, false, message.type);
        return;
      }
      if (message.type === "payment_update") {
        paymentSeen = true;
        return finish();
      }
      if (message.type !== "state" || !message.game) return;
      const game = message.game;
      if (lastSent >= 0 && game.moveCount > lastSent) {
        record("ws.moveRoundTrip", performance.now() - sentAt, true);
        lastSent = -1;
      }
      if (game.status === "finished") {
        result = game;
        return finish();
      }
      if (game.status !== "active" || game.turn !== game.yourSeat || lastSent >= 0) return;
      const moveCount = game.moveCount;
      lastSent = moveCount;
      const think = THINK_MS[0] + Math.random() * (THINK_MS[1] - THINK_MS[0]);
      setTimeout(() => {
        sentAt = performance.now();
        socket.send(
          JSON.stringify({
            type: "move",
            gameId,
            moveId: crypto.randomUUID(),
            move: game.yourSeat === 0 ? 0 : 1,
          }),
        );
      }, think);
    });
  });
  return { user, socket, done };
}

async function waitForRoom(bountyId: string, as: User): Promise<string> {
  for (let i = 0; i < 120; i++) {
    const { data } = await call<{ bounty: { status: string; gameRoomId: string | null } }>(
      "bounty.poll",
      "GET",
      `/bounties/${bountyId}`,
      as,
    );
    if (data.bounty.gameRoomId) return data.bounty.gameRoomId;
    if (["lock_failed", "cancelled"].includes(data.bounty.status)) {
      throw new Error(`bounty ${data.bounty.status}`);
    }
    await sleep(500);
  }
  throw new Error("bounty never locked");
}

interface PairResult {
  paid: boolean;
  challenger: User;
  opponent: User;
  challengerSeat: number;
  winnerSeat: number | null;
}

async function playPair(challenger: User, opponent: User, paid: boolean): Promise<PairResult> {
  const t0 = performance.now();
  if (paid) await call("wallet.faucet", "POST", "/wallet/faucet", challenger);
  const { data: created } = await call<{ bounty: { id: string; challengerSeat: number } }>(
    "bounty.create",
    "POST",
    "/bounties",
    challenger,
    { gameId: "connect-four", amount: paid ? BOUNTY.toString() : "0", mode: "friend" },
  );
  const bountyId = created.bounty.id;
  await call("bounty.accept", "POST", `/bounties/${bountyId}/accept`, opponent);
  const gameId = await waitForRoom(bountyId, challenger);
  record(paid ? "game.setupPaid" : "game.setupFree", performance.now() - t0, true);

  const seats = [connect(challenger, gameId, paid), connect(opponent, gameId, paid)];
  const [final] = await Promise.all(seats.map((s) => s.done));
  gamesFinished++;
  record("game.total", performance.now() - t0, true);
  const winnerSeat = final!.outcome?.kind === "win" ? final!.outcome.winner! : null;
  if (winnerSeat !== 0) wrongOutcome++;
  return { paid, challenger, opponent, challengerSeat: created.bounty.challengerSeat, winnerSeat };
}

async function checkWallets(results: PairResult[]) {
  let checked = 0;
  let wrong = 0;
  await pool(
    results.filter((r) => r.paid),
    64,
    async (r) => {
      const wallet = async (u: User) =>
        (
          await call<{ wallet: { available: string; locked: string } }>(
            "wallet.get",
            "GET",
            "/wallet",
            u,
          )
        ).data.wallet;
      const [c, o] = await Promise.all([wallet(r.challenger), wallet(r.opponent)]);
      const opponentWon = r.winnerSeat !== null && r.winnerSeat !== r.challengerSeat;
      const expectC = FAUCET - (opponentWon ? BOUNTY : 0n);
      const expectO = opponentWon ? BOUNTY : 0n;
      checked++;
      if (BigInt(c.available) !== expectC || c.locked !== "0" || BigInt(o.available) !== expectO)
        wrong++;
    },
  );
  return { checked, wrong };
}

// ---------------------------------------------------------------------------------------------
// Run
// ---------------------------------------------------------------------------------------------

let phase = "sign-up";
const sampler = sampleServer(() => phase);
const report: Record<string, unknown> = {
  startedAt: new Date().toISOString(),
  settings: {
    USERS,
    SIGNUP_CONCURRENCY,
    BROWSE_SECONDS,
    BROWSE_CONCURRENCY,
    PAIRS,
    PAID_SHARE,
    RAMP_SECONDS,
  },
};

// 1. Sign-up
let t = performance.now();
let lastLog = 0;
await pool(
  Array.from({ length: USERS }, (_, i) => i),
  SIGNUP_CONCURRENCY,
  async (i) => {
    await signUp(i);
    if (users.length - lastLog >= 5_000) {
      lastLog = users.length;
      const s = (performance.now() - t) / 1000;
      console.log(`  ${users.length} users signed up (${(users.length / s).toFixed(0)}/s)`);
    }
  },
);
let seconds = (performance.now() - t) / 1000;
report.signUp = {
  seconds: Math.round(seconds),
  users: users.length,
  usersPerSecond: Number((users.length / seconds).toFixed(1)),
  endpoints: summarise(["auth.challenge", "auth.signIn", "me.confirmAge", "signUp.total"], seconds),
};
console.log(`Sign-up: ${users.length}/${USERS} users in ${seconds.toFixed(0)} s`);

// 2. Browse
phase = "browse";
const browse = [
  ["me", "/me"],
  ["me", "/me"],
  ["me", "/me"],
  ["me", "/me"],
  ["wallet.get", "/wallet"],
  ["wallet.get", "/wallet"],
  ["wallet.get", "/wallet"],
  ["bounties.open", "/bounties/open"],
  ["bounties.open", "/bounties/open"],
  ["bounties.mine", "/me/bounties"],
] as const;
t = performance.now();
const deadline = Date.now() + BROWSE_SECONDS * 1000;
await Promise.all(
  Array.from({ length: BROWSE_CONCURRENCY }, async () => {
    while (Date.now() < deadline) {
      const user = users[Math.floor(Math.random() * users.length)]!;
      const [name, path] = browse[Math.floor(Math.random() * browse.length)]!;
      await call(name, "GET", path, user).catch(() => undefined);
    }
  }),
);
seconds = (performance.now() - t) / 1000;
const browseStats = summarise(["me", "wallet.get", "bounties.open", "bounties.mine"], seconds);
report.browse = {
  seconds: Math.round(seconds),
  concurrency: BROWSE_CONCURRENCY,
  requestsPerSecond: Number(browseStats.reduce((sum, e) => sum + e.perSecond, 0).toFixed(1)),
  endpoints: browseStats,
};
console.log(
  `Browse: ${(report.browse as { requestsPerSecond: number }).requestsPerSecond} requests/s`,
);
for (const name of ["me", "wallet.get", "bounties.open", "bounties.mine"]) latencies.delete(name);

// 3. Play
phase = "play";
t = performance.now();
const pairs = Math.min(PAIRS, Math.floor(users.length / 2));
const results: PairResult[] = [];
const gameErrors = new Map<string, number>();
await Promise.all(
  Array.from({ length: pairs }, async (_, i) => {
    await sleep((i / pairs) * RAMP_SECONDS * 1000);
    try {
      results.push(await playPair(users[2 * i]!, users[2 * i + 1]!, i < pairs * PAID_SHARE));
    } catch (error) {
      const key = (error as Error).message.slice(0, 80);
      gameErrors.set(key, (gameErrors.get(key) ?? 0) + 1);
    }
  }),
);
seconds = (performance.now() - t) / 1000;
const wallets = await checkWallets(results);
for (const socket of sockets) socket.close();
const peakSockets = Math.max(
  ...metrics.filter((m) => m.phase === "play").map((m) => Number(m.websockets)),
);
report.play = {
  seconds: Math.round(seconds),
  games: pairs,
  finished: gamesFinished,
  paidGames: results.filter((r) => r.paid).length,
  wrongOutcome,
  walletsChecked: wallets.checked,
  walletsWrong: wallets.wrong,
  peakWebSockets: peakSockets,
  errors: Object.fromEntries(gameErrors),
  endpoints: summarise(
    [
      "wallet.faucet",
      "bounty.create",
      "bounty.accept",
      "bounty.poll",
      "game.setupFree",
      "game.setupPaid",
      "ws.connect",
      "ws.moveRoundTrip",
      "game.total",
      "wallet.get",
    ],
    seconds,
  ),
};
console.log(
  `Play: ${gamesFinished}/${pairs} games finished, peak ${peakSockets} sockets, ${wallets.wrong}/${wallets.checked} paid wallets wrong`,
);

sampling = false;
await sampler;
const peak = (key: string, ph: string) =>
  Math.max(...metrics.filter((m) => m.phase === ph).map((m) => Number(m[key] ?? 0)));
report.server = Object.fromEntries(
  ["sign-up", "browse", "play"].map((ph) => [
    ph,
    {
      peakRssMb: peak("rssMb", ph),
      peakCpuCores: peak("cpuCores", ph),
      peakEventLoopBusy: peak("eventLoopBusy", ph),
      peakLagP99Ms: peak("lagP99Ms", ph),
    },
  ]),
);
report.failures = Object.fromEntries(failures);
report.finishedAt = new Date().toISOString();

const out = process.env.STRESS_REPORT ?? "stress-report.json";
writeFileSync(out, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
process.exit(0);
