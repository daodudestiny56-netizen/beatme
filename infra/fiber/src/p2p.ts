import { createHash } from "node:crypto";

import type { NodeDef } from "./config.js";

const BASE58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function base58(bytes: Buffer): string {
  let n = BigInt(`0x${bytes.toString("hex")}`);
  let out = "";
  while (n > 0n) {
    out = BASE58[Number(n % 58n)] + out;
    n /= 58n;
  }
  for (const byte of bytes) {
    if (byte !== 0) break;
    out = `1${out}`;
  }
  return out;
}

/**
 * The tentacle peer id for a node pubkey: base58 of the sha2-256 multihash (0x12 0x20 + digest)
 * of the compressed secp256k1 key. Checked against the testnet bootnodes' published ids.
 */
export function peerId(pubkeyHex: string): string {
  const digest = createHash("sha256").update(Buffer.from(pubkeyHex, "hex")).digest();
  return base58(Buffer.concat([Buffer.from([0x12, 0x20]), digest]));
}

/** Local nodes do not announce addresses, so peers dial them with this full multiaddr. */
export const localPeerAddress = (node: NodeDef, pubkeyHex: string): string =>
  `/ip4/127.0.0.1/tcp/${node.p2pPort}/p2p/${peerId(pubkeyHex)}`;
