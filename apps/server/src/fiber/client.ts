/**
 * Typed client for the Fiber node JSON-RPC (fnn v0.10.1). It exposes only the methods BeatMe
 * uses, validates every response, and converts Fiber's hex numbers to bigint.
 *
 * Reads are retried on network errors; writes are never retried automatically, because a
 * retried send_payment after a timeout could pay twice.
 */
import { z } from "zod";

/** The only RPC methods the server may call. Anything else is refused before it is sent. */
export const FIBER_METHODS = [
  "node_info",
  "list_channels",
  "new_invoice",
  "get_invoice",
  "settle_invoice",
  "cancel_invoice",
  "send_payment",
  "get_payment",
] as const;
export type FiberMethod = (typeof FIBER_METHODS)[number];

const READ_METHODS: ReadonlySet<FiberMethod> = new Set([
  "node_info",
  "list_channels",
  "get_invoice",
  "get_payment",
]);

export type InvoiceStatus = "Open" | "Received" | "Paid" | "Cancelled" | "Expired";
export type PaymentStatus = "Created" | "Inflight" | "Success" | "Failed";

const Hex = z.string().regex(/^0x[0-9a-fA-F]*$/);
const HexNumber = Hex.transform((value) => BigInt(value));
const Hash = z.string().regex(/^0x[0-9a-fA-F]{64}$/);

const InvoiceStatusSchema = z.enum(["Open", "Received", "Paid", "Cancelled", "Expired"]);
const PaymentStatusSchema = z.enum(["Created", "Inflight", "Success", "Failed"]);

const NodeInfoSchema = z.object({
  version: z.string(),
  pubkey: z.string(),
  peers_count: HexNumber,
  channel_count: HexNumber,
});

const ChannelSchema = z.object({
  channel_id: Hash,
  pubkey: z.string(),
  state: z.object({ state_name: z.string() }),
  local_balance: HexNumber,
  remote_balance: HexNumber,
  offered_tlc_balance: HexNumber,
  received_tlc_balance: HexNumber,
});

const InvoiceResultSchema = z.object({ invoice_address: z.string().min(1) });
const InvoiceStatusResultSchema = z.object({ status: InvoiceStatusSchema });
const PaymentResultSchema = z.object({
  payment_hash: Hash,
  status: PaymentStatusSchema,
  failed_error: z.string().nullish(),
  fee: HexNumber,
});

export interface NodeInfo {
  version: string;
  pubkey: string;
  peersCount: number;
  channelCount: number;
}

export interface Channel {
  channelId: string;
  peerPubkey: string;
  state: string;
  localBalance: bigint;
  remoteBalance: bigint;
  /** Our funds held in outgoing hold payments. */
  offeredTlcBalance: bigint;
  /** Incoming funds held for us. */
  receivedTlcBalance: bigint;
}

export interface Payment {
  paymentHash: string;
  status: PaymentStatus;
  failedError: string | null;
  fee: bigint;
}

/** Fiber answered with a JSON-RPC error. */
export class FiberRpcError extends Error {
  constructor(
    readonly method: FiberMethod,
    readonly code: number,
    message: string,
  ) {
    super(`Fiber ${method} failed: ${message}`);
    this.name = "FiberRpcError";
  }
}

/** The node could not be reached, timed out, or answered with something that is not JSON-RPC. */
export class FiberUnavailableError extends Error {
  constructor(
    readonly method: string,
    cause: unknown,
  ) {
    super(
      `Fiber node unavailable for ${method}: ${cause instanceof Error ? cause.message : String(cause)}`,
      {
        cause,
      },
    );
    this.name = "FiberUnavailableError";
  }
}

export interface FiberClientOptions {
  /** e.g. http://127.0.0.1:8227 */
  url: string;
  /** Biscuit token for nodes with RPC auth enabled. */
  authToken?: string;
  /** Per-request timeout. Default 10 s. */
  timeoutMs?: number;
  /** Extra attempts for read methods after a network error. Default 2. */
  readRetries?: number;
}

const hex = (value: bigint | number) => `0x${value.toString(16)}`;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

let requestId = 0;

export class FiberClient {
  private readonly timeoutMs: number;
  private readonly readRetries: number;

  constructor(private readonly options: FiberClientOptions) {
    this.timeoutMs = options.timeoutMs ?? 10_000;
    this.readRetries = options.readRetries ?? 2;
  }

  /** Sends one whitelisted call. Exported for tests; use the typed methods instead. */
  async call(method: string, params?: Record<string, unknown>): Promise<unknown> {
    if (!(FIBER_METHODS as readonly string[]).includes(method)) {
      throw new Error(`Fiber method "${method}" is not on the whitelist`);
    }
    const fiberMethod = method as FiberMethod;
    const attempts = READ_METHODS.has(fiberMethod) ? 1 + this.readRetries : 1;
    let lastError: unknown;
    for (let attempt = 0; attempt < attempts; attempt++) {
      if (attempt > 0) await sleep(200 * attempt);
      try {
        return await this.send(fiberMethod, params);
      } catch (error) {
        if (!(error instanceof FiberUnavailableError)) throw error;
        lastError = error;
      }
    }
    throw lastError;
  }

  private async send(method: FiberMethod, params?: Record<string, unknown>): Promise<unknown> {
    let body: { result?: unknown; error?: { code: number; message: string } };
    try {
      const response = await fetch(this.options.url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(this.options.authToken ? { authorization: `Bearer ${this.options.authToken}` } : {}),
        },
        // Fiber takes one params object in an array, or an empty array for no params.
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: ++requestId,
          method,
          params: params ? [params] : [],
        }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      body = (await response.json()) as typeof body;
    } catch (error) {
      throw new FiberUnavailableError(method, error);
    }
    if (body.error) throw new FiberRpcError(method, body.error.code, body.error.message);
    if (!("result" in body)) throw new FiberUnavailableError(method, "response has no result");
    return body.result;
  }

  private async parsed<T extends z.ZodType>(
    schema: T,
    method: FiberMethod,
    params?: Record<string, unknown>,
  ): Promise<z.infer<T>> {
    const result = schema.safeParse(await this.call(method, params));
    if (!result.success) {
      throw new FiberUnavailableError(method, `unexpected response: ${result.error.message}`);
    }
    return result.data;
  }

  async nodeInfo(): Promise<NodeInfo> {
    const info = await this.parsed(NodeInfoSchema, "node_info");
    return {
      version: info.version,
      pubkey: info.pubkey,
      peersCount: Number(info.peers_count),
      channelCount: Number(info.channel_count),
    };
  }

  async listChannels(peerPubkey?: string): Promise<Channel[]> {
    const { channels } = await this.parsed(
      z.object({ channels: z.array(ChannelSchema) }),
      "list_channels",
      peerPubkey ? { pubkey: peerPubkey } : {},
    );
    return channels.map((c) => ({
      channelId: c.channel_id,
      peerPubkey: c.pubkey,
      state: c.state.state_name,
      localBalance: c.local_balance,
      remoteBalance: c.remote_balance,
      offeredTlcBalance: c.offered_tlc_balance,
      receivedTlcBalance: c.received_tlc_balance,
    }));
  }

  /**
   * Creates a hold invoice: payable, but the payment is only held until we settle it with the
   * preimage of `paymentHash` (sha256) or cancel it. Returns the encoded invoice.
   */
  async newHoldInvoice(input: {
    amount: bigint;
    paymentHash: string;
    description: string;
    expirySeconds: number;
  }): Promise<string> {
    const { invoice_address } = await this.parsed(InvoiceResultSchema, "new_invoice", {
      amount: hex(input.amount),
      currency: "Fibt",
      description: input.description,
      payment_hash: input.paymentHash,
      hash_algorithm: "sha256",
      expiry: hex(input.expirySeconds),
    });
    return invoice_address;
  }

  /**
   * Creates an ordinary invoice: the node picks the preimage and the payment settles at once.
   * Used for faucet top-ups and withdrawals, never for bounties.
   */
  async newInvoice(input: {
    amount: bigint;
    description: string;
    expirySeconds: number;
  }): Promise<{ invoice: string; paymentHash: string }> {
    const result = await this.parsed(
      z.object({
        invoice_address: z.string().min(1),
        invoice: z.object({ data: z.object({ payment_hash: Hash }) }),
      }),
      "new_invoice",
      {
        amount: hex(input.amount),
        currency: "Fibt",
        description: input.description,
        hash_algorithm: "sha256",
        expiry: hex(input.expirySeconds),
      },
    );
    return { invoice: result.invoice_address, paymentHash: result.invoice.data.payment_hash };
  }

  async getInvoiceStatus(paymentHash: string): Promise<InvoiceStatus> {
    const { status } = await this.parsed(InvoiceStatusResultSchema, "get_invoice", {
      payment_hash: paymentHash,
    });
    return status;
  }

  /** Releases a held payment to the payee. */
  async settleInvoice(paymentHash: string, preimage: string): Promise<void> {
    await this.call("settle_invoice", { payment_hash: paymentHash, payment_preimage: preimage });
  }

  /** Cancels an invoice; a held payment returns to the payer. */
  async cancelInvoice(paymentHash: string): Promise<InvoiceStatus> {
    const { status } = await this.parsed(InvoiceStatusResultSchema, "cancel_invoice", {
      payment_hash: paymentHash,
    });
    return status;
  }

  async sendPayment(input: { invoice: string; timeoutSeconds?: number }): Promise<Payment> {
    return toPayment(
      await this.parsed(PaymentResultSchema, "send_payment", {
        invoice: input.invoice,
        ...(input.timeoutSeconds ? { timeout: hex(input.timeoutSeconds) } : {}),
      }),
    );
  }

  async getPayment(paymentHash: string): Promise<Payment> {
    return toPayment(
      await this.parsed(PaymentResultSchema, "get_payment", { payment_hash: paymentHash }),
    );
  }
}

/** The Fiber calls the services use. FiberClient implements it; tests use a fake network. */
export type FiberApi = Pick<
  FiberClient,
  | "nodeInfo"
  | "listChannels"
  | "newHoldInvoice"
  | "newInvoice"
  | "getInvoiceStatus"
  | "settleInvoice"
  | "cancelInvoice"
  | "sendPayment"
  | "getPayment"
>;

function toPayment(p: z.infer<typeof PaymentResultSchema>): Payment {
  return {
    paymentHash: p.payment_hash,
    status: p.status,
    failedError: p.failed_error ?? null,
    fee: p.fee,
  };
}
