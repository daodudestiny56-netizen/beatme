/**
 * An in-memory Fiber network for tests. It moves money the way the testnet spike showed:
 * - paying a hold invoice moves the amount from the payer's local balance into an offered TLC
 *   and leaves the invoice "Received";
 * - settling (with the right sha256 preimage) pays the payee; cancelling returns the funds;
 * - paying an ordinary invoice settles at once.
 * Every node has one channel to the hub; liquidity is per node, which is enough for our flows.
 */
import { createHash, randomBytes } from "node:crypto";

import {
  FiberRpcError,
  FiberUnavailableError,
  type Channel,
  type FiberApi,
  type FiberMethod,
  type InvoiceStatus,
  type Payment,
} from "../fiber/client.js";
import type { FiberDirectory } from "../fiber/nodes.js";

interface NodeState {
  name: string;
  pubkey: string;
  local: bigint;
  offered: bigint;
  received: bigint;
  /** The other side of the node's channel: how much more it can receive. */
  remote: bigint;
}

interface Invoice {
  owner: string;
  amount: bigint;
  preimage: string | null;
  status: InvoiceStatus;
  payer: string | null;
}

interface PaymentState {
  payer: string;
  status: Payment["status"];
  failedError: string | null;
}

const sha256 = (hex: string) =>
  `0x${createHash("sha256")
    .update(Buffer.from(hex.slice(2), "hex"))
    .digest("hex")}`;

export class FakeFiberNetwork implements FiberDirectory {
  private readonly nodes = new Map<string, NodeState>();
  private readonly urls = new Map<string, string>();
  private readonly invoices = new Map<string, Invoice>();
  private readonly payments = new Map<string, PaymentState>();
  private readonly failures = new Map<string, FiberMethod>();
  readonly hub: FiberApi;

  constructor(hubBalance = 10_000n * 100_000_000n) {
    this.hub = this.addNode("hub", "http://fake-hub", hubBalance);
  }

  addNode(name: string, rpcUrl: string, balance: bigint): FiberApi {
    this.nodes.set(name, {
      name,
      pubkey: `02${createHash("sha256").update(name).digest("hex")}`,
      local: balance,
      offered: 0n,
      received: 0n,
      remote: 10_000n * 100_000_000n,
    });
    this.urls.set(rpcUrl, name);
    return this.api(name);
  }

  node(rpcUrl: string): FiberApi {
    const name = this.urls.get(rpcUrl);
    if (!name) throw new Error(`No fake node at ${rpcUrl}`);
    return this.api(name);
  }

  /** The next call to `method` on node `name` fails as if the node were unreachable. */
  failNext(name: string, method: FiberMethod) {
    this.failures.set(name, method);
  }

  /** Sets how much more a node can receive (the other side of its channel). */
  setInbound(name: string, amount: bigint) {
    this.state(name).remote = amount;
  }

  balance(name: string) {
    const { local, offered, received } = this.state(name);
    return { local, offered, received };
  }

  private state(name: string): NodeState {
    const node = this.nodes.get(name);
    if (!node) throw new Error(`No fake node ${name}`);
    return node;
  }

  private api(name: string): FiberApi {
    const guard = (method: FiberMethod) => {
      if (this.failures.get(name) === method) {
        this.failures.delete(name);
        throw new FiberUnavailableError(method, "fake outage");
      }
    };
    const invoice = (hash: string, method: FiberMethod) => {
      const found = this.invoices.get(hash);
      if (found?.owner !== name) throw new FiberRpcError(method, -32000, "invoice not found");
      return found;
    };
    const newInvoice = (amount: bigint, hash: string, preimage: string | null) => {
      if (this.invoices.has(hash))
        throw new FiberRpcError("new_invoice", -32000, "duplicated invoice");
      this.invoices.set(hash, { owner: name, amount, preimage, status: "Open", payer: null });
      return `fibt-fake-${hash.slice(2, 18)}`;
    };

    return {
      nodeInfo: () => {
        guard("node_info");
        const node = this.state(name);
        return Promise.resolve({
          version: "0.10.1",
          pubkey: node.pubkey,
          peersCount: 1,
          channelCount: 1,
        });
      },

      listChannels: () => {
        guard("list_channels");
        const node = this.state(name);
        const channel: Channel = {
          channelId: `0x${createHash("sha256").update(`ch-${name}`).digest("hex")}`,
          peerPubkey: "02hub",
          state: "ChannelReady",
          localBalance: node.local,
          remoteBalance: node.remote,
          offeredTlcBalance: node.offered,
          receivedTlcBalance: node.received,
        };
        return Promise.resolve([channel]);
      },

      newHoldInvoice: ({ amount, paymentHash }) => {
        guard("new_invoice");
        return Promise.resolve(newInvoice(amount, paymentHash, null));
      },

      newInvoice: ({ amount }) => {
        guard("new_invoice");
        const preimage = `0x${randomBytes(32).toString("hex")}`;
        const paymentHash = sha256(preimage);
        return Promise.resolve({ invoice: newInvoice(amount, paymentHash, preimage), paymentHash });
      },

      getInvoiceStatus: (hash) => {
        guard("get_invoice");
        return Promise.resolve(invoice(hash, "get_invoice").status);
      },

      settleInvoice: (hash, preimage) => {
        guard("settle_invoice");
        const inv = invoice(hash, "settle_invoice");
        if (inv.status !== "Received" || !inv.payer) {
          throw new FiberRpcError(
            "settle_invoice",
            -32000,
            `cannot settle a ${inv.status} invoice`,
          );
        }
        if (sha256(preimage) !== hash)
          throw new FiberRpcError("settle_invoice", -32000, "wrong preimage");
        this.settle(hash, inv);
        return Promise.resolve();
      },

      cancelInvoice: (hash) => {
        guard("cancel_invoice");
        const inv = invoice(hash, "cancel_invoice");
        if (inv.status === "Paid")
          throw new FiberRpcError("cancel_invoice", -32000, "invoice already paid");
        if (inv.status === "Cancelled") {
          throw new FiberRpcError("cancel_invoice", -32000, "invoice already cancelled");
        }
        if (inv.status === "Received" && inv.payer) {
          const payer = this.state(inv.payer);
          payer.offered -= inv.amount;
          payer.local += inv.amount;
          this.state(name).received -= inv.amount;
          this.payments.set(hash, {
            payer: inv.payer,
            status: "Failed",
            failedError: "invoice cancelled",
          });
        }
        inv.status = "Cancelled";
        return Promise.resolve(inv.status);
      },

      sendPayment: ({ invoice: encoded }) => {
        guard("send_payment");
        const hash = [...this.invoices.keys()].find(
          (h) => `fibt-fake-${h.slice(2, 18)}` === encoded,
        );
        const inv = hash ? this.invoices.get(hash) : undefined;
        if (!hash || !inv) throw new FiberRpcError("send_payment", -32000, "invalid invoice");
        if (this.payments.has(hash))
          throw new FiberRpcError("send_payment", -32000, "payment already sent");
        const payer = this.state(name);
        if (inv.status !== "Open" || payer.local < inv.amount) {
          this.payments.set(hash, {
            payer: name,
            status: "Failed",
            failedError: "no route with enough balance",
          });
          return Promise.resolve(this.paymentOf(hash));
        }
        payer.local -= inv.amount;
        payer.offered += inv.amount;
        this.state(inv.owner).received += inv.amount;
        inv.payer = name;
        inv.status = "Received";
        this.payments.set(hash, { payer: name, status: "Inflight", failedError: null });
        if (inv.preimage) this.settle(hash, inv); // ordinary invoices settle at once
        return Promise.resolve(this.paymentOf(hash));
      },

      getPayment: (hash) => {
        guard("get_payment");
        if (this.payments.get(hash)?.payer !== name) {
          throw new FiberRpcError("get_payment", -32000, "payment not found");
        }
        return Promise.resolve(this.paymentOf(hash));
      },
    };
  }

  private settle(hash: string, inv: Invoice) {
    const payer = this.state(inv.payer!);
    const payee = this.state(inv.owner);
    payer.offered -= inv.amount;
    payer.remote += inv.amount;
    payee.received -= inv.amount;
    payee.local += inv.amount;
    payee.remote -= inv.amount;
    inv.status = "Paid";
    this.payments.set(hash, { payer: inv.payer!, status: "Success", failedError: null });
  }

  private paymentOf(hash: string): Payment {
    const p = this.payments.get(hash)!;
    return { paymentHash: hash, status: p.status, failedError: p.failedError, fee: 0n };
  }
}
