import cookie from "@fastify/cookie";
import rateLimit from "@fastify/rate-limit";
import { DISCONNECT_GRACE_MS } from "@beatme/shared";
import { sql } from "drizzle-orm";
import Fastify, { type FastifyInstance, type FastifyServerOptions } from "fastify";
import { ZodError } from "zod";

import { authRoutes } from "./auth/routes.js";
import { bountyRoutes } from "./bounties/routes.js";
import { BountyService } from "./bounties/service.js";
import { joyIdCredentialCheck, type JoyIdCredentialCheck } from "./auth/verify.js";
import type { Config } from "./config.js";
import type { Db } from "./db/client.js";
import { AppError, errorBody } from "./errors.js";
import { fiberDirectory, type FiberDirectory } from "./fiber/nodes.js";
import { PreimageBox } from "./fiber/preimage-box.js";
import { gameRoutes } from "./games/routes.js";
import { GameServer, type GameServerOptions } from "./games/server.js";
import { treasurySender, type OnchainSender } from "./wallet/onchain.js";
import { testnetDepositChain, type DepositChain } from "./wallet/deposit-chain.js";
import { DepositService } from "./wallet/deposits.js";
import { walletRoutes } from "./wallet/routes.js";
import { WalletService } from "./wallet/service.js";
import { shopRoutes } from "./shop/routes.js";
import { ShopService } from "./shop/service.js";
import { phoneFaucetRoutes } from "./phone-faucet/routes.js";
import { PhoneFaucetService } from "./phone-faucet/service.js";

export interface AppDeps {
  config: Config;
  db: Db;
  /** Defaults to JoyID's credential API; tests pass a stub. */
  checkJoyIdCredential?: JoyIdCredentialCheck;
  /** Defaults to real Fiber RPC clients; tests pass a fake network. */
  fiber?: FiberDirectory;
  /** Defaults to the treasury wallet if TREASURY_PRIVATE_KEY is set, else withdrawals are off. */
  onchain?: OnchainSender | null;
  /** Deposit addresses on CKB; defaults to testnet if TREASURY_PRIVATE_KEY is set, else off. */
  depositChain?: DepositChain | null;
  /** Game timings; tests shorten them. */
  gameOptions?: Partial<GameServerOptions>;
}

function loggerOptions(config: Config): FastifyServerOptions["logger"] {
  if (config.NODE_ENV === "test") return false;
  return {
    level: config.LOG_LEVEL,
    // Never log cookies or auth headers.
    redact: ["req.headers.cookie", "req.headers.authorization"],
    ...(config.NODE_ENV === "development"
      ? { transport: { target: "pino-pretty", options: { translateTime: "HH:MM:ss" } } }
      : {}),
  };
}

export async function buildApp({
  config,
  db,
  checkJoyIdCredential = joyIdCredentialCheck(config.JOYID_SERVER_URL),
  fiber = fiberDirectory(config),
  onchain = config.TREASURY_PRIVATE_KEY ? treasurySender(config.TREASURY_PRIVATE_KEY) : null,
  depositChain = config.TREASURY_PRIVATE_KEY
    ? testnetDepositChain(config.TREASURY_PRIVATE_KEY)
    : null,
  gameOptions = {},
}: AppDeps): Promise<FastifyInstance> {
  // Trust X-Forwarded-For only from the configured number of proxy hops (TRUST_PROXY).
  const hops = config.TRUST_PROXY;
  const app = Fastify({
    logger: loggerOptions(config),
    trustProxy: hops === false ? false : (_address: string, hop: number) => hop < hops,
  });

  // The API only ever answers with JSON: it may not be framed, sniffed or used to load anything.
  app.addHook("onSend", (_request, reply, payload, done) => {
    reply.header("X-Content-Type-Options", "nosniff");
    reply.header("X-Frame-Options", "DENY");
    reply.header("Referrer-Policy", "no-referrer");
    reply.header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
    done(null, payload);
  });

  // Cookies go with any same-site request, so a page on another origin of the same site (a
  // sibling subdomain, another localhost port) could act as the player. Browsers always send
  // Origin on POSTs and WebSocket upgrades: only configured web origins may change anything.
  // Normalised the way browsers send it (no trailing slash, lower-case host, no default port).
  const allowedOrigins = new Set(config.WEB_ORIGIN.map((origin) => new URL(origin).origin));
  app.addHook("onSend", (request, reply, payload, done) => {
    const origin = request.headers.origin;
    const isPublicFundingApi =
      request.url.startsWith("/shop/") || request.url.startsWith("/phone-faucet/");
    if (isPublicFundingApi && origin && allowedOrigins.has(origin)) {
      reply.header("Access-Control-Allow-Origin", origin);
      reply.header("Vary", "Origin");
    }
    done(null, payload);
  });
  app.addHook("onRequest", (request, _reply, done) => {
    const changesState =
      !["GET", "HEAD", "OPTIONS"].includes(request.method) ||
      request.headers.upgrade?.toLowerCase() === "websocket";
    const origin = request.headers.origin;
    if (changesState && origin && !allowedOrigins.has(origin)) {
      done(new AppError("forbidden", "This request came from another site."));
      return;
    }
    done();
  });
  app.options("/shop/*", async (request, reply) => {
    const origin = request.headers.origin;
    const requestedMethod = request.headers["access-control-request-method"];
    if (!origin || !allowedOrigins.has(origin)) {
      throw new AppError("forbidden", "This request came from another site.");
    }
    if (requestedMethod !== "POST" && requestedMethod !== "GET") {
      throw new AppError("forbidden", "This shop request method is not allowed.");
    }
    const requestedHeaders = request.headers["access-control-request-headers"] ?? "";
    if (requestedHeaders && requestedHeaders.toLowerCase() !== "content-type") {
      throw new AppError("forbidden", "This shop request header is not allowed.");
    }
    return reply
      .code(204)
      .header("Access-Control-Allow-Origin", origin)
      .header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
      .header("Access-Control-Allow-Headers", "content-type")
      .header("Access-Control-Max-Age", "600")
      .header("Vary", "Origin")
      .send();
  });
  app.options("/phone-faucet/*", async (request, reply) => {
    const origin = request.headers.origin;
    const requestedMethod = request.headers["access-control-request-method"];
    if (!origin || !allowedOrigins.has(origin)) {
      throw new AppError("forbidden", "This request came from another site.");
    }
    if (requestedMethod !== "POST") {
      throw new AppError("forbidden", "This faucet request method is not allowed.");
    }
    const requestedHeaders = request.headers["access-control-request-headers"] ?? "";
    if (requestedHeaders && requestedHeaders.toLowerCase() !== "content-type") {
      throw new AppError("forbidden", "This faucet request header is not allowed.");
    }
    return reply
      .code(204)
      .header("Access-Control-Allow-Origin", origin)
      .header("Access-Control-Allow-Methods", "POST, OPTIONS")
      .header("Access-Control-Allow-Headers", "content-type")
      .header("Access-Control-Max-Age", "600")
      .header("Vary", "Origin")
      .send();
  });
  app.decorateRequest("user", null);
  await app.register(cookie);

  await app.register(rateLimit, {
    max: config.RATE_LIMIT_PER_MINUTE,
    timeWindow: "1 minute",
    errorResponseBuilder: (_request, context) => ({
      statusCode: context.statusCode,
      ...errorBody("rate_limited", "Too many requests. Please wait a moment and try again."),
    }),
  });

  // Every error leaves the server in the shared ApiError shape.
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.status).send(errorBody(error.code, error.message));
    }
    if (error instanceof ZodError) {
      const issue = error.issues[0];
      const message = issue
        ? `${issue.path.join(".") || "request"}: ${issue.message}`
        : "Invalid request";
      return reply.status(400).send(errorBody("validation", message));
    }
    const status = (error as { statusCode?: number }).statusCode;
    if (status === 429) {
      return reply
        .status(429)
        .send(errorBody("rate_limited", "Too many requests. Please wait a moment and try again."));
    }
    if (status !== undefined && status >= 400 && status < 500) {
      return reply.status(status).send(errorBody("validation", (error as Error).message));
    }
    request.log.error({ err: error }, "unhandled error");
    return reply.status(500).send(errorBody("internal", "Something went wrong on our side."));
  });

  app.setNotFoundHandler((request, reply) =>
    reply.status(404).send(errorBody("not_found", `No route for ${request.method} ${request.url}`)),
  );

  app.get("/health", async (_request, reply) => {
    try {
      await db.execute(sql`select 1`);
      return { status: "ok", db: "ok" };
    } catch {
      return reply.status(503).send({ status: "degraded", db: "down" });
    }
  });

  authRoutes(app, { db, config, checkJoyIdCredential });
  const wallet = new WalletService({ db, config, fiber, onchain, log: app.log });
  const deposits = depositChain
    ? new DepositService({ db, wallet, chain: depositChain, log: app.log })
    : null;
  walletRoutes(app, { db, wallet, deposits });
  const shop = new ShopService({ db, config, fiber });
  shopRoutes(app, shop);
  phoneFaucetRoutes(app, new PhoneFaucetService({ db, config, onchain, log: app.log }));
  app.decorate("deposits", deposits);
  const bounties = new BountyService({
    db,
    config,
    fiber,
    wallet,
    box: new PreimageBox(config.PREIMAGE_KEY),
    log: app.log,
  });
  bountyRoutes(app, { db, bounties });
  app.decorate("bounties", bounties);
  app.decorate("wallet", wallet);
  const gameServer = new GameServer(
    { db, bounties, log: app.log },
    {
      graceMs: DISCONNECT_GRACE_MS,
      noShowMs: config.GAME_NO_SHOW_MINUTES * 60_000,
      ...gameOptions,
    },
  );
  await gameRoutes(app, { db, server: gameServer });
  app.decorate("games", gameServer);
  app.addHook("onClose", () => gameServer.close());

  return app;
}

declare module "fastify" {
  interface FastifyInstance {
    /** The bounty service, for the startup recovery and the game server. */
    bounties: BountyService;
    /** The hosted wallet: balances, faucet, withdrawals and their reconciliation. */
    wallet: WalletService;
    /** The real-time game server. */
    games: GameServer;
    /** On-chain deposits, or null when the server has no treasury key. */
    deposits: DepositService | null;
  }
}
