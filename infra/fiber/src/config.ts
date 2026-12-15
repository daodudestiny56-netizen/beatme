import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** The Fiber release we build against. Pinned: see docs/DECISIONS.md. */
export const FNN_VERSION = "v0.10.1";

/** Official release assets and their SHA-256 digests, copied from the GitHub release. */
export const FNN_ASSETS: Readonly<Record<string, { file: string; sha256: string }>> = {
  "win32-x64": {
    file: `fnn_${FNN_VERSION}-x86_64-windows.tar.gz`,
    sha256: "d4830db4d73e398d20531a512590f1231c694e4d9d42e3fe882bfd0acb5241ac",
  },
  "linux-x64": {
    file: `fnn_${FNN_VERSION}-x86_64-linux-portable.tar.gz`,
    sha256: "a60206ba5f7056ba939cb889c9468f9892f9279c4e735ff3cdd555a692586bd7",
  },
  "linux-arm64": {
    file: `fnn_${FNN_VERSION}-aarch64-linux-portable.tar.gz`,
    sha256: "015241859f52abfd3d3c3debb4081f879b97fca73700ec007488c1468e34e06b",
  },
  "darwin-x64": {
    file: `fnn_${FNN_VERSION}-x86_64-darwin-portable.tar.gz`,
    sha256: "cf61e8023aca89d19b02a4a5d8faf328715501c9076a9cde7322c8402bf05be2",
  },
  "darwin-arm64": {
    file: `fnn_${FNN_VERSION}-aarch64-darwin-portable.tar.gz`,
    sha256: "8562ae74db9182412f1bc5032f490a061b63aae22d9ce9038d0bfed340f518c8",
  },
};

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const BIN_DIR = join(ROOT, "bin", FNN_VERSION);
export const NODES_DIR = join(ROOT, "nodes");
export const ENV_FILE = join(ROOT, ".env");
export const TREASURY_KEY_FILE = join(NODES_DIR, "treasury.key");

const exe = process.platform === "win32" ? ".exe" : "";
export const FNN_BIN = join(BIN_DIR, `fnn${exe}`);
export const TESTNET_CONFIG = join(BIN_DIR, "config", "testnet", "config.yml");

export type NodeRole = "hub" | "wallet" | "merchant";

export interface NodeDef {
  name: string;
  role: NodeRole;
  p2pPort: number;
  rpcPort: number;
}

/**
 * How many hosted wallet nodes to run: FIBER_WALLETS in the environment or in infra/fiber/.env,
 * 2 by default (enough to play locally). A public deployment runs more, because each player who
 * receives a bounty needs a node of their own; idle, empty nodes go back to the pool.
 */
function walletCount(): number {
  let value = process.env.FIBER_WALLETS;
  if (!value && existsSync(ENV_FILE)) {
    value = /^FIBER_WALLETS=(\d+)\s*$/m.exec(readFileSync(ENV_FILE, "utf8"))?.[1];
  }
  const count = Number(value ?? 2);
  if (!Number.isInteger(count) || count < 2 || count > 60) {
    throw new Error(`FIBER_WALLETS must be a whole number from 2 to 60, got "${value}"`);
  }
  return count;
}

/**
 * Topology: one hub that routes every payment, and hosted wallet nodes that each open one
 * channel to the hub. Ports step by 10 so each node keeps the 8227/8228 pattern.
 */
export const NODES: readonly NodeDef[] = [
  { name: "hub", role: "hub", p2pPort: 8228, rpcPort: 8227 },
  ...Array.from({ length: walletCount() }, (_, i) => ({
    name: `wallet-${i + 1}`,
    role: "wallet" as const,
    p2pPort: 8238 + i * 10,
    rpcPort: 8237 + i * 10,
  })),
  { name: "shop", role: "merchant", p2pPort: 8838, rpcPort: 8837 },
];

export const nodeDir = (node: NodeDef): string => join(NODES_DIR, node.name);

/**
 * fnn encrypts ckb/key on first start, so `setup` saves each node's testnet address next to it
 * while the key is still plain hex.
 */
export const nodeAddressFile = (node: NodeDef): string => join(nodeDir(node), "address");

export function nodeAddress(node: NodeDef): string {
  const file = nodeAddressFile(node);
  if (!existsSync(file)) throw new Error(`Missing ${file}. Run "pnpm fiber setup".`);
  return readFileSync(file, "utf8").trim();
}
export const rpcUrl = (node: NodeDef): string => `http://127.0.0.1:${node.rpcPort}`;

export function getNode(name: string): NodeDef {
  const node = NODES.find((n) => n.name === name);
  if (!node) throw new Error(`Unknown node "${name}"`);
  return node;
}

const CKB = 100_000_000n;

/** Each wallet funds its channel to the hub with this much. */
export const WALLET_CHANNEL_FUNDING = 500n * CKB;
/** The hub adds this much to every channel a wallet opens, so payments can flow both ways. */
export const HUB_CHANNEL_CONTRIBUTION = 500n * CKB;
/** Extra on-chain CKB per node for transaction fees and cell occupancy. */
const FEE_BUFFER = 200n * CKB;

/** How much on-chain CKB each node needs before it can open or accept its channels. */
export function requiredFunding(node: NodeDef): bigint {
  const channelCount = BigInt(NODES.filter((n) => n.role !== "hub").length);
  return node.role === "hub"
    ? HUB_CHANNEL_CONTRIBUTION * channelCount + FEE_BUFFER
    : WALLET_CHANNEL_FUNDING + FEE_BUFFER;
}

/** Reads infra/fiber/.env (KEY=value lines). Created by `pnpm fiber setup`. */
export function loadEnv(): Record<string, string> {
  if (!existsSync(ENV_FILE)) {
    throw new Error(`Missing ${ENV_FILE}. Run "pnpm fiber setup" first.`);
  }
  const env: Record<string, string> = {};
  for (const line of readFileSync(ENV_FILE, "utf8").split(/\r?\n/)) {
    const match = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (match?.[1] && match[2] !== undefined) env[match[1]] = match[2];
  }
  return env;
}
