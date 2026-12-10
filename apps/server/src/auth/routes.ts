import {
  API_ROUTES,
  ConfirmAgeRequestSchema,
  JoyIdLoginRequestSchema,
  UpdateProfileRequestSchema,
  type ApiResponse,
} from "@beatme/shared";
import type { FastifyInstance, FastifyRequest } from "fastify";

import type { Config } from "../config.js";
import type { Db } from "../db/client.js";
import { AppError } from "../errors.js";
import { confirmAge, renameUser, signInUser, toMe, type UserRow } from "../users/service.js";
import { playerStats } from "../users/stats.js";
import { consumeChallenge, createChallenge } from "./challenge.js";
import { SESSION_COOKIE, createSession, deleteSession, userForToken } from "./sessions.js";
import { verifySignedMessage, type JoyIdCredentialCheck } from "./verify.js";

declare module "fastify" {
  interface FastifyRequest {
    /** The signed-in user, set by `requireUser`. */
    user: UserRow | null;
  }
}

export interface AuthDeps {
  db: Db;
  config: Config;
  checkJoyIdCredential: JoyIdCredentialCheck;
}

/** preHandler for routes that need a session. */
export function requireUser(db: Db) {
  return async (request: FastifyRequest) => {
    const token = request.cookies[SESSION_COOKIE];
    const user = token ? await userForToken(db, token) : null;
    if (!user) throw new AppError("unauthorized", "Please sign in to continue.");
    request.user = user;
  };
}

/** The user set by `requireUser`. */
export function currentUser(request: FastifyRequest): UserRow {
  if (!request.user) throw new AppError("unauthorized", "Please sign in to continue.");
  return request.user;
}

export function authRoutes(app: FastifyInstance, { db, config, checkJoyIdCredential }: AuthDeps) {
  const authenticated = { preHandler: requireUser(db) };
  const sessionTtlMs = config.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000;

  // Tighter per-IP limits than the API default: sign-in is where throwaway accounts are made.
  const signInLimit = {
    config: { rateLimit: { max: config.SIGN_IN_PER_MINUTE, timeWindow: "1 minute" } },
  };
  const challengeLimit = {
    config: { rateLimit: { max: config.SIGN_IN_PER_MINUTE * 3, timeWindow: "1 minute" } },
  };

  app.post(
    API_ROUTES.authChallenge.path,
    challengeLimit,
    async (): Promise<ApiResponse<"authChallenge">> => {
      const challenge = await createChallenge(db, new Date(), config.WEB_ORIGIN[0]);
      return { ...challenge, expiresAt: challenge.expiresAt.toISOString() };
    },
  );

  app.post(
    API_ROUTES.authJoyId.path,
    signInLimit,
    async (request, reply): Promise<ApiResponse<"authJoyId">> => {
      const body = JoyIdLoginRequestSchema.parse(request.body);
      if (!(await consumeChallenge(db, body.message))) {
        throw new AppError("unauthorized", "This sign-in request has expired. Please try again.");
      }
      if (!(await verifySignedMessage(body, checkJoyIdCredential))) {
        throw new AppError("unauthorized", "We could not verify your wallet's signature.");
      }
      const user = await signInUser(db, body.address);
      const session = await createSession(db, user.id, sessionTtlMs);
      reply.setCookie(SESSION_COOKIE, session.token, {
        httpOnly: true,
        sameSite: "lax",
        // Secure whenever the app is served over https, not only when NODE_ENV says production.
        secure:
          config.NODE_ENV === "production" ||
          config.WEB_ORIGIN.some((origin) => origin.startsWith("https:")),
        path: "/",
        expires: session.expiresAt,
      });
      return { me: toMe(user) };
    },
  );

  app.post(API_ROUTES.authLogout.path, authenticated, async (request, reply) => {
    const token = request.cookies[SESSION_COOKIE];
    if (token) await deleteSession(db, token);
    reply.clearCookie(SESSION_COOKIE, { path: "/" });
    return reply.status(204).send();
  });

  app.get(API_ROUTES.me.path, authenticated, (request): ApiResponse<"me"> => ({
    me: toMe(currentUser(request)),
  }));

  app.post(
    API_ROUTES.confirmAge.path,
    authenticated,
    async (request): Promise<ApiResponse<"confirmAge">> => {
      ConfirmAgeRequestSchema.parse(request.body);
      return { me: toMe(await confirmAge(db, currentUser(request).id)) };
    },
  );

  app.post(
    API_ROUTES.updateProfile.path,
    authenticated,
    async (request): Promise<ApiResponse<"updateProfile">> => {
      const { displayName } = UpdateProfileRequestSchema.parse(request.body);
      return { me: toMe(await renameUser(db, currentUser(request).id, displayName)) };
    },
  );

  app.get(
    API_ROUTES.myStats.path,
    authenticated,
    async (request): Promise<ApiResponse<"myStats">> => ({
      stats: await playerStats(db, currentUser(request).id),
    }),
  );
}
