// Phone check for the browser-node spike: isolation, start-up time, and peers.
const checks = document.getElementById("checks");
const detail = document.getElementById("detail");
const row = (text, cls = "wait") => {
  const li = document.createElement("li");
  li.className = cls;
  li.textContent = text;
  checks.appendChild(li);
  return li;
};
const set = (li, text, cls) => {
  li.textContent = text;
  li.className = cls;
};

row(
  `Browser: ${navigator.userAgent
    .replace(/\(.*?\)/, "")
    .trim()
    .slice(0, 80)}`,
  "wait",
);
row(
  globalThis.crossOriginIsolated
    ? "✓ Page is cross-origin isolated"
    : "✗ Page is NOT cross-origin isolated",
  globalThis.crossOriginIsolated ? "ok" : "bad",
);
row(
  typeof SharedArrayBuffer === "function"
    ? "✓ SharedArrayBuffer available"
    : "✗ No SharedArrayBuffer",
  typeof SharedArrayBuffer === "function" ? "ok" : "bad",
);

document.getElementById("go").onclick = async (event) => {
  event.target.disabled = true;
  const load = row("Downloading the Fiber node (about 7.5 MB compressed)…");
  const t0 = performance.now();
  try {
    const [{ Fiber, randomSecretKey }, { parseDocument }] = await Promise.all([
      import("@nervosnetwork/fiber-js"),
      import("yaml"),
    ]);
    set(load, `✓ Downloaded in ${((performance.now() - t0) / 1000).toFixed(1)} s`, "ok");
    const start = row("Starting the node…");
    const t1 = performance.now();
    const fiber = new Fiber();
    const config = parseDocument(fiber.getDefaultConfig("testnet", "https://testnet.ckbapp.dev/"), {
      schema: "failsafe",
    });
    config.setIn(["fiber", "listening_addr"], "/ip4/127.0.0.1/tcp/8228");
    config.setIn(
      ["fiber", "bootnode_addrs"],
      [
        "/dns4/thrall.fiber.channel/tcp/443/wss/p2p/Qmes1EBD4yNo9Ywkfe6eRw9tG1nVNGLDmMud1xJMsoYFKy",
        "/dns4/onyxia.fiber.channel/tcp/443/wss/p2p/QmdyQWjPtbK4NWWsvy8s69NGJaQULwgeQDT5ZpNDrTNaeV",
      ],
    );
    config.setIn(["fiber", "announce_listening_addr"], "false");
    await fiber.start(
      config.toString({ lineWidth: 0 }),
      randomSecretKey(),
      randomSecretKey(),
      undefined,
      "error",
      "/phone-check",
    );
    const info = await fiber.nodeInfo();
    set(
      start,
      `✓ Node started in ${((performance.now() - t1) / 1000).toFixed(1)} s (Fiber ${info.version})`,
      "ok",
    );
    const peers = row("Connecting to the public testnet nodes…");
    const t2 = performance.now();
    for (let i = 0; i < 30; i++) {
      const { peers: list } = await fiber.listPeers();
      if (list.length > 0) {
        const names = list.map((p) =>
          p.address.includes("thrall")
            ? "thrall"
            : p.address.includes("onyxia")
              ? "onyxia"
              : "peer",
        );
        set(
          peers,
          `✓ Connected to ${list.length} public node(s): ${names.join(", ")} in ${((performance.now() - t2) / 1000).toFixed(1)} s`,
          "ok",
        );
        row("All checks passed: this phone can run a Fiber node.", "ok");
        detail.textContent = `node ${info.pubkey}`;
        return;
      }
      await new Promise((r) => setTimeout(r, 1000));
    }
    set(peers, "✗ No peers after 30 s", "bad");
  } catch (error) {
    row(`✗ ${error?.message ?? error}`, "bad");
    detail.textContent = String(error?.stack ?? error);
  }
};
