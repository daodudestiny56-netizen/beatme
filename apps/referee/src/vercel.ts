/// <reference lib="dom" />

import { handle } from "./handler.js";

export async function handleVercelRequest(request: Request, path: string): Promise<Response> {
  const secret = process.env.REFEREE_SECRET;
  if (!secret) return new Response("Referee is not configured", { status: 503 });

  const url = new URL(request.url);
  url.pathname = path;
  const init: RequestInit = { method: request.method, headers: request.headers };
  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = await request.arrayBuffer();
  }
  return handle(new Request(url, init), { REFEREE_SECRET: secret });
}
