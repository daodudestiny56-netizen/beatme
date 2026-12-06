/**
 * Spike: a Fiber node running in this browser tab (fiber-js / WebAssembly).
 * window.spike is driven by run.mjs (Playwright) or by the button on a phone.
 */
import { Fiber, randomSecretKey } from "@nervosnetwork/fiber-js";
import { parseDocument } from "yaml";

const log = (...args) => {
  const line = args.map((a) => (typeof a === "string" ? a : JSON.stringify(a))).join(" ");
  document.getElementById("log").textContent += `${line}\n`;
  console.log(line);
};
document.getElementById("iso").textContent = String(globalThis.crossOriginIsolated);

const hex = (bytes) => `0x${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
const unhex = (h) =>
  new Uint8Array(
    h
      .replace(/^0x/, "")
      .match(/../g)
      .map((b) => parseInt(b, 16)),
  );

let fiber;

async function start({ bootnodes, ckbKey, fiberKey, prefix = "/spike" } = {}) {
  const t0 = performance.now();
  fiber = new Fiber();
  const config = parseDocument(fiber.getDefaultConfig("testnet", "https://testnet.ckbapp.dev/"), {
    schema: "failsafe",
  });
  config.setIn(["fiber", "listening_addr"], "/ip4/127.0.0.1/tcp/8228");
  config.setIn(
    ["fiber", "bootnode_addrs"],
    bootnodes ?? [
      "/dns4/thrall.fiber.channel/tcp/443/wss/p2p/Qmes1EBD4yNo9Ywkfe6eRw9tG1nVNGLDmMud1xJMsoYFKy",
      "/dns4/onyxia.fiber.channel/tcp/443/wss/p2p/QmdyQWjPtbK4NWWsvy8s69NGJaQULwgeQDT5ZpNDrTNaeV",
    ],
  );
  config.setIn(["fiber", "announce_listening_addr"], "false");
  const ckb = ckbKey ? unhex(ckbKey) : randomSecretKey();
  const node = fiberKey ? unhex(fiberKey) : randomSecretKey();
  await fiber.start(config.toString({ lineWidth: 0 }), node, ckb, undefined, "info", prefix);
  const ms = Math.round(performance.now() - t0);
  const info = await fiber.nodeInfo();
  log(`started in ${ms} ms`, { pubkey: info.pubkey, version: info.version });
  return { ms, info, ckbKey: hex(ckb), fiberKey: hex(node) };
}

const invoke = (name, params) => fiber.invokeCommand(name, params === undefined ? [] : [params]);

window.spike = { start, invoke, log, fiber: () => fiber };
document.getElementById("go").onclick = () => start().catch((e) => log("ERROR", String(e)));
log(
  "ready; isolated =",
  globalThis.crossOriginIsolated,
  "| SharedArrayBuffer:",
  typeof SharedArrayBuffer,
);
