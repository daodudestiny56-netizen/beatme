import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";

import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { FiberClient, FiberRpcError, FiberUnavailableError } from "./client.js";
import { hashPreimage, newHold } from "./preimage.js";

/** What the mock node does for a method: return a result, an RPC error, hang, or drop. */
type Behaviour =
  | { result: unknown }
  | { error: { code: number; message: string } }
  | { hang: true }
  | { garbage: true };

interface Received {
  method: string;
  params: unknown[];
  authorization: string | undefined;
}

const behaviours = new Map<string, Behaviour[]>();
const received: Received[] = [];
let server: Server;
let url: string;

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve) => {
    let data = "";
    req.on("data", (chunk: Buffer) => (data += chunk.toString()));
    req.on("end", () => resolve(data));
  });
}

/** Queue behaviours for a method; the last one repeats. */
const on = (method: string, ...queue: Behaviour[]) => behaviours.set(method, queue);

beforeAll(async () => {
  server = createServer((req, res) => {
    void readBody(req).then((raw) => {
      const body = JSON.parse(raw) as { id: number; method: string; params: unknown[] };
      received.push({
        method: body.method,
        params: body.params,
        authorization: req.headers.authorization,
      });
      const queue = behaviours.get(body.method) ?? [
        { error: { code: -32601, message: "Method not found" } },
      ];
      const behaviour = queue.length > 1 ? queue.shift()! : queue[0]!;
      if ("hang" in behaviour) return; // never answer
      if ("garbage" in behaviour) {
        res.end("<html>bad gateway</html>");
        return;
      }
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ jsonrpc: "2.0", id: body.id, ...behaviour }));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(() => {
  behaviours.clear();
  received.length = 0;
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

const HASH = `0x${"ab".repeat(32)}`;
const client = () => new FiberClient({ url, timeoutMs: 300, readRetries: 2 });

describe("FiberClient", () => {
  it("reads node info and converts hex counts", async () => {
    on("node_info", {
      result: {
        version: "0.10.1",
        pubkey: "02ab",
        peers_count: "0x2",
        channel_count: "0x1",
        extra: 1,
      },
    });
    await expect(client().nodeInfo()).resolves.toEqual({
      version: "0.10.1",
      pubkey: "02ab",
      peersCount: 2,
      channelCount: 1,
    });
    expect(received[0]?.params).toEqual([]);
  });

  it("lists channels with bigint balances", async () => {
    on("list_channels", {
      result: {
        channels: [
          {
            channel_id: HASH,
            pubkey: "03cd",
            state: { state_name: "ChannelReady" },
            local_balance: "0x9502f9000",
            remote_balance: "0x0",
            offered_tlc_balance: "0x3b9aca00",
            received_tlc_balance: "0x0",
          },
        ],
      },
    });
    const [channel] = await client().listChannels("03cd");
    expect(channel).toEqual({
      channelId: HASH,
      peerPubkey: "03cd",
      state: "ChannelReady",
      localBalance: 40_000_000_000n,
      remoteBalance: 0n,
      offeredTlcBalance: 1_000_000_000n,
      receivedTlcBalance: 0n,
    });
    expect(received[0]?.params).toEqual([{ pubkey: "03cd" }]);
  });

  it("creates a sha256 hold invoice with hex amounts", async () => {
    on("new_invoice", { result: { invoice_address: "fibt1000...", invoice: {} } });
    const invoice = await client().newHoldInvoice({
      amount: 1_000_000_000n,
      paymentHash: HASH,
      description: "BeatMe bounty",
      expirySeconds: 3600,
    });
    expect(invoice).toBe("fibt1000...");
    expect(received[0]?.params).toEqual([
      {
        amount: "0x3b9aca00",
        currency: "Fibt",
        description: "BeatMe bounty",
        payment_hash: HASH,
        hash_algorithm: "sha256",
        expiry: "0xe10",
      },
    ]);
  });

  it("reads, settles and cancels invoices", async () => {
    on("get_invoice", { result: { status: "Received" } });
    on("settle_invoice", { result: null });
    on("cancel_invoice", { result: { status: "Cancelled", invoice_address: "x", invoice: {} } });
    const c = client();
    await expect(c.getInvoiceStatus(HASH)).resolves.toBe("Received");
    await expect(c.settleInvoice(HASH, `0x${"11".repeat(32)}`)).resolves.toBeUndefined();
    await expect(c.cancelInvoice(HASH)).resolves.toBe("Cancelled");
    expect(received.map((r) => r.method)).toEqual([
      "get_invoice",
      "settle_invoice",
      "cancel_invoice",
    ]);
  });

  it("sends and reads payments", async () => {
    const payment = { payment_hash: HASH, status: "Inflight", failed_error: null, fee: "0x0" };
    on("send_payment", { result: payment });
    on("get_payment", { result: { ...payment, status: "Failed", failed_error: "no path" } });
    const c = client();
    await expect(c.sendPayment({ invoice: "fibt1..." })).resolves.toEqual({
      paymentHash: HASH,
      status: "Inflight",
      failedError: null,
      fee: 0n,
    });
    await expect(c.getPayment(HASH)).resolves.toMatchObject({
      status: "Failed",
      failedError: "no path",
    });
  });

  it("turns a JSON-RPC error into FiberRpcError", async () => {
    on("cancel_invoice", { error: { code: -32000, message: "invoice already paid" } });
    const error = await client()
      .cancelInvoice(HASH)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(FiberRpcError);
    expect(error).toMatchObject({ method: "cancel_invoice", code: -32000 });
  });

  it("rejects a response with the wrong shape", async () => {
    on("get_invoice", { result: { status: "Settled" } });
    await expect(client().getInvoiceStatus(HASH)).rejects.toBeInstanceOf(FiberUnavailableError);
  });

  it("treats a non-JSON answer as the node being unavailable", async () => {
    on("settle_invoice", { garbage: true });
    await expect(client().settleInvoice(HASH, HASH)).rejects.toBeInstanceOf(FiberUnavailableError);
  });

  it("retries reads after a timeout", async () => {
    on("get_invoice", { hang: true }, { result: { status: "Paid" } });
    await expect(client().getInvoiceStatus(HASH)).resolves.toBe("Paid");
    expect(received.filter((r) => r.method === "get_invoice")).toHaveLength(2);
  });

  it("gives up on reads after the retries", async () => {
    on("get_invoice", { hang: true });
    await expect(client().getInvoiceStatus(HASH)).rejects.toBeInstanceOf(FiberUnavailableError);
    expect(received).toHaveLength(3);
  });

  it("never retries a payment, which could pay twice", async () => {
    on("send_payment", { hang: true });
    await expect(client().sendPayment({ invoice: "fibt1..." })).rejects.toBeInstanceOf(
      FiberUnavailableError,
    );
    expect(received).toHaveLength(1);
  });

  it("refuses methods that are not on the whitelist", async () => {
    await expect(client().call("shutdown_channel", {})).rejects.toThrow("not on the whitelist");
    expect(received).toHaveLength(0);
  });

  it("sends the Biscuit token when configured", async () => {
    on("node_info", {
      result: { version: "x", pubkey: "p", peers_count: "0x0", channel_count: "0x0" },
    });
    await new FiberClient({ url, authToken: "tok" }).nodeInfo();
    await new FiberClient({ url }).nodeInfo();
    expect(received.map((r) => r.authorization)).toEqual(["Bearer tok", undefined]);
  });

  it("reports an unreachable node", async () => {
    const dead = new FiberClient({ url: "http://127.0.0.1:9", timeoutMs: 300, readRetries: 0 });
    await expect(dead.nodeInfo()).rejects.toBeInstanceOf(FiberUnavailableError);
  });
});

describe("referee preimages", () => {
  it("are 32 random bytes whose sha256 is the payment hash", () => {
    const hold = newHold();
    expect(hold.preimage).toMatch(/^0x[0-9a-f]{64}$/);
    expect(hold.paymentHash).toBe(hashPreimage(hold.preimage));
    expect(newHold().preimage).not.toBe(hold.preimage);
  });

  it("match a known sha256 vector", () => {
    // sha256 of 32 zero bytes.
    expect(hashPreimage(`0x${"00".repeat(32)}`)).toBe(
      "0x66687aadf862bd776c8fc18b8e9f8e20089714856ee233b3902a591d0d5f2925",
    );
  });
});
