// Step 1: does a Fiber node boot inside Chrome and reach the public testnet nodes?
import { chromium } from "../../node_modules/playwright-core/index.mjs";
const browser = await chromium.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
});
const page = await browser.newPage();
page.on("console", (m) => {
  const t = m.text();
  if (!/DEBUG|TRACE/.test(t)) console.log("  [page]", t.slice(0, 220));
});
page.on("pageerror", (e) => console.log("  [pageerror]", e.message));
const t0 = Date.now();
await page.goto("http://localhost:5190/");
await page.waitForFunction(() => window.spike, null, { timeout: 120000 });
console.log(
  "page + 16 MB bundle loaded in",
  Date.now() - t0,
  "ms; isolated:",
  await page.evaluate(() => crossOriginIsolated),
);
const started = await page.evaluate(() => window.spike.start());
console.log("STARTED", started.ms, "ms", started.info.pubkey);
for (let i = 0; i < 12; i++) {
  await page.waitForTimeout(5000);
  const peers = await page.evaluate(() => window.spike.invoke("list_peers"));
  console.log(`peers after ${(i + 1) * 5}s:`, JSON.stringify(peers).slice(0, 300));
  if ((peers?.peers ?? []).length > 0) break;
}
const graph = await page.evaluate(() =>
  window.spike.invoke("graph_nodes", {}).catch((e) => String(e)),
);
console.log(
  "graph nodes known:",
  Array.isArray(graph?.nodes) ? graph.nodes.length : JSON.stringify(graph).slice(0, 200),
);
await browser.close();
