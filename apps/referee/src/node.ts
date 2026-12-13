/**
 * Runs the referee locally on Node, for development and demos without a Cloudflare account:
 *   REFEREE_SECRET=<64 hex> PORT=8787 pnpm --filter @beatme/referee dev
 * Without REFEREE_SECRET it makes a throwaway one (games won't survive a restart).
 */
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";

import { handle } from "./handler.js";

const secret = process.env.REFEREE_SECRET ?? randomBytes(32).toString("hex");
if (!process.env.REFEREE_SECRET) console.warn("REFEREE_SECRET not set: using a throwaway secret");
const port = Number(process.env.PORT ?? 8787);

createServer((req, res) => {
  const chunks: Buffer[] = [];
  req.on("data", (chunk: Buffer) => chunks.push(chunk));
  req.on("end", () => {
    const body = chunks.length ? Buffer.concat(chunks) : undefined;
    const request = new Request(`http://localhost:${port}${req.url ?? "/"}`, {
      method: req.method ?? "GET",
      headers: Object.entries(req.headers).flatMap(([k, v]) =>
        v === undefined ? [] : [[k, Array.isArray(v) ? v.join(", ") : v] as [string, string]],
      ),
      ...(body && req.method !== "GET" && req.method !== "HEAD" ? { body } : {}),
    });
    handle(request, { REFEREE_SECRET: secret })
      .then(async (response) => {
        res.writeHead(response.status, Object.fromEntries(response.headers));
        res.end(Buffer.from(await response.arrayBuffer()));
      })
      .catch((error: unknown) => {
        console.error(error);
        res.writeHead(500).end();
      });
  });
}).listen(port, () => console.log(`referee on http://localhost:${port}`));
