/**
 * The phone-mode referee, as a standard fetch handler: it runs unchanged on Cloudflare Workers'
 * free tier, Deno Deploy, or Node (src/node.ts). It stores nothing.
 *
 *   GET  /health            -> { ok: true }
 *   GET  /hash/:gameId      -> { paymentHash }   sha256 of HMAC(secret, gameId)
 *   POST /claim             -> { preimage, outcome } when the signed events prove the opponent
 *                              (the hold invoice's owner) won; 409 with the replay's view if not
 *
 * The preimage only ever goes to a proven winner, and only the opponent's hold invoice uses it,
 * so revealing it can only ever pay the person who won.
 */
import { fromHex, opponentWon, refereePaymentHash, refereePreimage, replayGame } from "@beatme/p2p";
import { z } from "zod";

export interface RefereeEnv {
  /** 32 random bytes as hex. Never change it while games are running. */
  REFEREE_SECRET: string;
}

const MAX_BODY_BYTES = 512 * 1024;
const GAME_ID = /^[0-9a-f]{64}$/;

const EventShape = z.object({
  id: z.string(),
  pubkey: z.string(),
  created_at: z.number().int(),
  kind: z.number().int(),
  tags: z.array(z.array(z.string())),
  content: z.string(),
  sig: z.string(),
});
const ClaimSchema = z.object({
  challenge: EventShape,
  events: z.array(EventShape).max(3000),
});

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type",
  "access-control-max-age": "86400",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...CORS },
  });

function secretOf(env: RefereeEnv): Uint8Array<ArrayBuffer> {
  const secret = fromHex(env.REFEREE_SECRET ?? "");
  if (secret.length < 32) throw new Error("REFEREE_SECRET must be at least 32 bytes of hex");
  return secret;
}

export async function handle(
  request: Request,
  env: RefereeEnv,
  nowMs = Date.now(),
): Promise<Response> {
  const url = new URL(request.url);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });

  if (request.method === "GET" && url.pathname === "/health") return json({ ok: true });

  const hash = /^\/hash\/([^/]+)$/.exec(url.pathname);
  if (request.method === "GET" && hash) {
    const gameId = hash[1]!;
    if (!GAME_ID.test(gameId)) return json({ error: "Not a game id" }, 400);
    return json({ paymentHash: await refereePaymentHash(secretOf(env), gameId) });
  }

  if (request.method === "POST" && url.pathname === "/claim") {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return json({ error: "Too many events" }, 413);
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return json({ error: "Not JSON" }, 400);
    }
    const claim = ClaimSchema.safeParse(body);
    if (!claim.success) return json({ error: "Expected { challenge, events }" }, 400);

    const replay = replayGame(claim.data.challenge, claim.data.events, Math.floor(nowMs / 1000));
    if (!replay) return json({ error: "Not a valid BeatMe challenge" }, 400);
    const view = { status: replay.status, outcome: replay.outcome, moves: replay.moves.length };
    if (!opponentWon(replay))
      return json({ error: "No proven win for the invoice's owner", ...view }, 409);
    return json({ preimage: await refereePreimage(secretOf(env), replay.gameId), ...view });
  }

  return json({ error: "Not found" }, 404);
}

/** Cloudflare Workers entry. */
export default { fetch: (request: Request, env: RefereeEnv) => handle(request, env) };
