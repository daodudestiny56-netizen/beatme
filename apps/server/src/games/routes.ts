import websocket from "@fastify/websocket";
import {
  API_ROUTES,
  ClientMessageSchema,
  IdSchema,
  WS_PATH,
  type ApiResponse,
  type ServerMessage,
} from "@beatme/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";

import { currentUser, requireUser } from "../auth/routes.js";
import type { Db } from "../db/client.js";
import { AppError } from "../errors.js";
import type { Connection } from "./room.js";
import type { GameServer } from "./server.js";

const Params = z.object({ id: IdSchema });
/** Messages larger than this are refused; real moves are tiny. */
const MAX_MESSAGE_BYTES = 16 * 1024;
/** Messages per second each connection may send on average, and the largest burst. */
const MESSAGES_PER_SECOND = 20;
const MESSAGE_BURST = 40;
/** Open game sockets per user. */
const SOCKETS_PER_USER = 5;

export async function gameRoutes(
  app: FastifyInstance,
  { db, server }: { db: Db; server: GameServer },
) {
  await app.register(websocket, { options: { maxPayload: MAX_MESSAGE_BYTES } });
  const authenticated = { preHandler: requireUser(db) };

  app.get(
    API_ROUTES.getGame.path,
    authenticated,
    async (request): Promise<ApiResponse<"getGame">> => ({
      game: await server.snapshot(Params.parse(request.params).id, currentUser(request).id),
    }),
  );

  // Open sockets per user: a few tabs are fine, hundreds are an attack.
  const openSockets = new Map<string, number>();

  // The session cookie is checked before the upgrade: no session, no socket.
  app.get(WS_PATH, { websocket: true, ...authenticated }, (socket, request) => {
    const userId = currentUser(request).id;
    const sockets = (openSockets.get(userId) ?? 0) + 1;
    if (sockets > SOCKETS_PER_USER) {
      socket.close(1008, "Too many connections");
      return;
    }
    openSockets.set(userId, sockets);
    // HTTP rate limits only see the upgrade; messages get their own budget per connection.
    let tokens = MESSAGE_BURST;
    let refilledAt = Date.now();

    const conn: Connection = {
      userId,
      send: (message: ServerMessage) => {
        if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
      },
    };
    const fail = (error: unknown) => {
      const known = error instanceof AppError;
      if (!known) request.log.error({ err: error }, "websocket message failed");
      conn.send({
        type: "error",
        code: known ? error.code : "internal",
        message: known ? error.message : "Something went wrong on our side.",
      });
    };

    socket.on("message", (raw: Buffer) => {
      const now = Date.now();
      tokens = Math.min(MESSAGE_BURST, tokens + ((now - refilledAt) / 1000) * MESSAGES_PER_SECOND);
      refilledAt = now;
      if (tokens < 1) {
        socket.close(1008, "Too many messages");
        return;
      }
      tokens -= 1;
      let parsed: ReturnType<typeof ClientMessageSchema.safeParse>;
      try {
        parsed = ClientMessageSchema.safeParse(JSON.parse(raw.toString("utf8")));
      } catch {
        return conn.send({ type: "error", code: "validation", message: "Messages must be JSON." });
      }
      if (!parsed.success) {
        return conn.send({
          type: "error",
          code: "validation",
          message: "That message is not valid.",
        });
      }
      server.handle(conn, parsed.data).catch(fail);
    });
    socket.on("close", () => {
      const left = (openSockets.get(userId) ?? 1) - 1;
      if (left > 0) openSockets.set(userId, left);
      else openSockets.delete(userId);
      server.disconnect(conn);
    });
  });
}
