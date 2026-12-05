/**
 * Starts every local node and keeps them running until Ctrl+C.
 * Each node logs to infra/fiber/nodes/<name>/fnn.log.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { createWriteStream } from "node:fs";
import { join } from "node:path";

import { FNN_BIN, NODES, loadEnv, nodeDir } from "../config.js";
import { rpc, waitFor } from "../rpc.js";

const env = { ...process.env, ...loadEnv(), RUST_LOG: process.env.RUST_LOG ?? "info" };
const children: ChildProcess[] = [];

function stopAll() {
  for (const child of children) child.kill();
}
process.on("SIGINT", () => {
  console.log("\nStopping nodes...");
  stopAll();
  process.exit(0);
});

for (const node of NODES) {
  const dir = nodeDir(node);
  const log = createWriteStream(join(dir, "fnn.log"), { flags: "a" });
  const child = spawn(FNN_BIN, ["-c", join(dir, "config.yml"), "-d", dir], { env });
  child.stdout.pipe(log);
  child.stderr.pipe(log);
  child.on("exit", (code) => {
    console.error(`${node.name} exited with code ${code}. See ${join(dir, "fnn.log")}`);
    stopAll();
    process.exit(1);
  });
  children.push(child);
}

for (const node of NODES) {
  const info = await waitFor(
    `${node.name} RPC`,
    () => rpc<{ pubkey: string }>(node, "node_info").catch(() => undefined),
    { timeoutMs: 120_000, intervalMs: 1_000 },
  );
  console.log(`${node.name.padEnd(10)} up  rpc :${node.rpcPort}  pubkey ${info.pubkey}`);
}
console.log("\nAll nodes running. Press Ctrl+C to stop.");
