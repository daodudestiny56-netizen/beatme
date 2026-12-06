import type { FastifyBaseLogger } from "fastify";

import type { Config } from "../config.js";
import type { Db } from "../db/client.js";
import { walletNodes } from "../db/schema.js";
import { FiberClient, type FiberApi } from "./client.js";

/** How the services reach Fiber: the hub, and any hosted wallet node by its RPC URL. */
export interface FiberDirectory {
  hub: FiberApi;
  node(rpcUrl: string): FiberApi;
}

export function fiberDirectory(config: Config): FiberDirectory {
  const clients = new Map<string, FiberClient>();
  const client = (url: string) => {
    let existing = clients.get(url);
    if (!existing) {
      existing = new FiberClient({
        url,
        ...(config.FIBER_AUTH_TOKEN ? { authToken: config.FIBER_AUTH_TOKEN } : {}),
      });
      clients.set(url, existing);
    }
    return existing;
  };
  return { hub: client(config.HUB_RPC_URL), node: client };
}

/**
 * Registers the configured hosted wallet nodes, reading each pubkey from the node itself.
 * An unreachable node is skipped with a warning, so one bad node cannot stop the server.
 */
export async function syncWalletNodes(
  db: Db,
  fiber: FiberDirectory,
  nodes: readonly { name: string; rpcUrl: string }[],
  log: Pick<FastifyBaseLogger, "info" | "warn">,
): Promise<number> {
  let registered = 0;
  for (const { name, rpcUrl } of nodes) {
    try {
      const { pubkey } = await fiber.node(rpcUrl).nodeInfo();
      await db
        .insert(walletNodes)
        .values({ name, rpcUrl, pubkey })
        .onConflictDoUpdate({ target: walletNodes.name, set: { rpcUrl, pubkey } });
      registered++;
    } catch (error) {
      log.warn({ err: error, name, rpcUrl }, "wallet node unreachable, not registered");
    }
  }
  log.info(`${registered} of ${nodes.length} wallet nodes registered`);
  return registered;
}
