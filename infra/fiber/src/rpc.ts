import { rpcUrl, type NodeDef } from "./config.js";

export class RpcError extends Error {
  constructor(
    readonly method: string,
    readonly code: number,
    message: string,
  ) {
    super(`${method}: ${message} (code ${code})`);
    this.name = "RpcError";
  }
}

interface RpcResponse {
  result?: unknown;
  error?: { code: number; message: string };
}

let nextId = 1;

/**
 * Minimal JSON-RPC 2.0 call to a local fnn node. Dev tooling only: the server gets a typed,
 * whitelisted client in Session 13.
 */
export async function rpc<T = unknown>(
  node: NodeDef,
  method: string,
  params?: Record<string, unknown>,
): Promise<T> {
  const response = await fetch(rpcUrl(node), {
    method: "POST",
    headers: { "content-type": "application/json" },
    // Fiber takes one params object wrapped in an array, or an empty array for no params.
    body: JSON.stringify({ jsonrpc: "2.0", id: nextId++, method, params: params ? [params] : [] }),
    signal: AbortSignal.timeout(30_000),
  });
  const body = (await response.json()) as RpcResponse;
  if (body.error) throw new RpcError(method, body.error.code, body.error.message);
  return body.result as T;
}

/** Fiber encodes numbers as 0x-prefixed hex strings. */
export const hex = (value: bigint | number): string => `0x${value.toString(16)}`;
export const fromHex = (value: string): bigint => BigInt(value);

export const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Polls `check` every `intervalMs` until it returns a value, or throws after `timeoutMs`. */
export async function waitFor<T>(
  what: string,
  check: () => Promise<T | undefined>,
  { timeoutMs = 60_000, intervalMs = 250 } = {},
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await check();
    if (value !== undefined) return value;
    if (Date.now() > deadline)
      throw new Error(`Timed out after ${timeoutMs} ms waiting for ${what}`);
    await sleep(intervalMs);
  }
}
