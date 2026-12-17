/**
 * Phone mode end to end, through the real UI: two "phones" (separate Chrome profiles, so separate
 * Nostr identities and Fiber nodes) find each other over public Nostr relays and play.
 *
 *   node e2e/phone-mode.mjs free   a free chess game: presence, challenge, accept, signed moves
 *   node e2e/phone-mode.mjs addresses   start both test nodes and print their funding addresses
 *   node e2e/phone-mode.mjs paid   the same with a 10 CKB bounty locked phone to phone on Fiber
 *                                  testnet: waits for both nodes to be funded (it prints their
 *                                  addresses for the faucet), opens their channels to thrall, then
 *                                  plays twice (opponent wins: settled via the referee;
 *                                  challenger wins: cancelled and refunded)
 *
 * Needs `vite preview` on :4173 (built with phone mode) and the referee on :8787
 * (`pnpm --filter @beatme/referee dev`). Profiles live in e2e/.phone/ so nodes and channels
 * survive between runs.
 */
import { mkdirSync } from "node:fs";

import { chromium } from "playwright-core";

const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const BASE = process.env.BASE ?? "http://localhost:4173";
const MODE = process.argv[2] ?? "free";
const started = Date.now();
const at = () => `${((Date.now() - started) / 1000).toFixed(0)}s`;
const log = (step, detail = "") => console.log(`[${at()}] ✓ ${step}${detail ? `: ${detail}` : ""}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

mkdirSync(new URL("./.phone/", import.meta.url), { recursive: true });
mkdirSync(new URL("./out/", import.meta.url), { recursive: true });

async function phone(name) {
  const dir = new URL(`./.phone/${name}`, import.meta.url).pathname.slice(1);
  const context = await chromium.launchPersistentContext(dir, {
    executablePath: CHROME,
    headless: true,
    viewport: { width: 390, height: 844 },
    permissions: ["geolocation"],
    // Both phones in Lagos, a couple of km apart: they should see each other as "near you".
    geolocation:
      name === "kunle"
        ? { latitude: 6.5244, longitude: 3.3792 }
        : { latitude: 6.531, longitude: 3.39 },
  });
  const page = context.pages()[0] ?? (await context.newPage());
  // Fail loudly instead of waiting forever on a click that can't happen.
  page.setDefaultTimeout(90_000);
  page.on("pageerror", (e) => console.log(`[${name} pageerror]`, e.message.slice(0, 200)));
  page.on("console", (m) => {
    if (m.type() === "error" && !/favicon|404/.test(m.text()))
      console.log(`[${name}]`, m.text().slice(0, 200));
  });
  await page.goto(`${BASE}/play`);
  return { name, context, page };
}

async function setName(p, name) {
  const later = p.page.getByRole("button", { name: "Maybe later" });
  await p.page.getByRole("link", { name: "Near you" }).last().waitFor();
  if (await later.isVisible()) await later.click();
  await p.page.getByRole("link", { name: "Near you" }).last().click();
  await p.page.getByRole("button", { name: "Change" }).click();
  await p.page.getByRole("textbox").fill(name);
  await p.page.getByRole("button", { name: "Save" }).click();
  await p.page.getByText(`You appear as ${name}`).waitFor();
  await p.page.getByRole("button", { name: "Find players near me" }).click();
  await p.page.getByText("Showing players within about 5 to 10 km.").waitFor({ timeout: 30_000 });
}

/** Ensures the phone's node runs and, for paid games, is funded with an open channel. */
async function readyNode(p, needChannel) {
  await p.page.getByRole("link", { name: "My node" }).last().click();
  const start = p.page.getByRole("button", { name: "Start my node" });
  const running = p.page.getByText(/^Running/).first();
  await Promise.race([start.waitFor({ timeout: 60_000 }), running.waitFor({ timeout: 60_000 })]);
  if (await start.isVisible().catch(() => false)) await start.click();
  await running.waitFor({ timeout: 180_000 });
  log(`${p.name}: node running`);
  if (!needChannel) return;
  const address = await p.page
    .locator("p.select-all")
    .textContent()
    .catch(() => null);
  if (address) await fund(p, address.trim());
  const open = p.page.getByRole("button", { name: "Open my channel" });
  await Promise.race([
    open.waitFor({ timeout: 300_000 }),
    p.page.getByText("Ready to play for bounties").waitFor({ timeout: 300_000 }),
  ]);
  if (await open.isVisible().catch(() => false)) {
    await open.click();
    log(`${p.name}: opening channel to thrall`);
  }
  await p.page.locator("text=You can receive").waitFor({ timeout: 600_000 });
  const prepare = p.page.getByRole("button", { name: /Send test CKB to the hub/ });
  if (await prepare.isVisible()) await prepare.click();
  for (;;) {
    const step = await p.page
      .locator("li.border-mint\\/40")
      .textContent()
      .catch(() => "");
    if (!step || /Ready to play/.test(step)) break;
    await sleep(3_000);
  }
  log(`${p.name}: ready for bounties`);
}

/**
 * Waits until the node's address holds enough test CKB to open its channel. Fund it from the CKB
 * testnet faucet (https://faucet.nervos.org): the address is printed here and shown in the app.
 */
async function fund(p, address) {
  const funded = () => p.page.getByRole("button", { name: "Open my channel" }).isVisible();
  if (await funded().catch(() => false)) return;
  console.log(`
>>> Fund ${p.name}'s node with at least 500 test CKB from https://faucet.nervos.org :
>>> ${address}
`);
  for (let i = 0; !(await funded().catch(() => false)); i++) {
    if (i > 720) throw new Error(`${p.name}'s node was not funded within an hour`);
    await sleep(5_000);
  }
  log(`${p.name}: funded on-chain`);
}

/** Kunle challenges Ama from "Near you"; returns the game URL path. */
async function challenge(kunle, ama, amountLabel) {
  await kunle.page.getByRole("link", { name: "Near you" }).last().click();
  const row = kunle.page
    .locator("section", { hasText: "Near you" })
    .locator("li", { hasText: "Ama" })
    .first();
  await row.waitFor({ timeout: 90_000 });
  const near = await row.getByText("Near you").isVisible();
  log("Kunle sees Ama", near ? "near you (~5 km area)" : "online");
  await row.getByRole("button", { name: "Challenge" }).click();
  await kunle.page.getByRole("button", { name: "Chess", exact: true }).click();
  await kunle.page.getByRole("button", { name: amountLabel, exact: true }).click();
  await kunle.page.getByRole("button", { name: "3 min + 2 s" }).click();
  await kunle.page.getByRole("button", { name: /^Send / }).click();
  await kunle.page.waitForURL(/\/play\/g\//);
  log("Kunle sent the challenge");
}

async function accept(ama, buttonName) {
  await ama.page.getByRole("link", { name: "Games" }).last().click();
  await ama.page.getByRole("button", { name: buttonName }).first().click({ timeout: 60_000 });
  await ama.page.waitForURL(/\/play\/g\//);
  log("Ama accepted");
}

/** Plays a mate for `winner` ("white" or "black"), clicking squares like a person. */
async function playMate(kunle, ama, winner) {
  await Promise.all([kunle, ama].map((p) =>
    p.page.getByRole("dialog").getByRole("button", { name: "Continue" }).click(),
  ));
  await Promise.all(
    [kunle, ama].map((p) => p.page.locator("[data-square]").first().waitFor({ timeout: 300_000 })),
  );
  const kunleWhite = await kunle.page.getByText("Your move").isVisible();
  const white = kunleWhite ? kunle : ama;
  const black = kunleWhite ? ama : kunle;
  const line =
    winner === "black"
      ? ["f2f3", "e7e5", "g2g4", "d8h4"]
      : ["e2e4", "e7e5", "f1c4", "b8c6", "d1h5", "g8f6", "h5f7"];
  for (const [i, uci] of line.entries()) {
    const mover = i % 2 === 0 ? white : black;
    await mover.page.getByText("Your move").waitFor({ timeout: 60_000 });
    await mover.page.locator(`[data-square="${uci.slice(0, 2)}"]`).click();
    await mover.page.locator(`[data-square="${uci.slice(2, 4)}"]`).click();
  }
  log(
    `played ${line.length} signed moves`,
    `${winner} mates; ${kunleWhite ? "Kunle" : "Ama"} is white`,
  );
  return { kunleWon: (winner === "white") === kunleWhite };
}

const kunle = await phone("kunle");
const ama = await phone("ama");
process.on("unhandledRejection", async (error) => {
  console.log("FAILED:", String(error?.message ?? error).split(String.fromCharCode(10))[0]);
  for (const p of [kunle, ama]) {
    try {
      await p.page.screenshot({
        path: `e2e/out/phone-fail-${p.name}.png`,
        fullPage: true,
      });
    } catch (screenshotError) {
      console.log(`[${p.name}] screenshot failed:`, String(screenshotError));
    }
    try {
      const text = await p.page.locator("main").innerText();
      console.log(`--- ${p.name} sees:`, text.replace(/\s+/g, " ").slice(0, 500));
    } catch (textError) {
      console.log(`[${p.name}] could not read page text:`, String(textError));
    }
  }
  process.exit(1);
});
await setName(kunle, "Kunle");
await setName(ama, "Ama");
log("both phones on /play with names");

if (MODE === "addresses") {
  // Start both nodes, print where to send faucet CKB, and stop.
  for (const p of [kunle, ama]) {
    await readyNode(p, false);
    const address = await p.page
      .locator("p.select-all")
      .textContent({ timeout: 60_000 })
      .catch(() => null);
    console.log(`${p.name}: ${address?.trim() ?? "already funded"}`);
  }
} else if (MODE === "free") {
  await challenge(kunle, ama, "Free");
  await accept(ama, "Accept");
  const { kunleWon } = await playMate(kunle, ama, "black");
  process.on("uncaughtException", async (error) => {
    console.log("FAILED:", error.message.split(String.fromCharCode(10))[0]);
    for (const p of [kunle, ama]) {
      await p.page.screenshot({ path: `e2e/out/phone-fail-${p.name}.png`, fullPage: true });
      console.log(`--- ${p.name} sees:`, (await p.page.locator("main").innerText()).slice(0, 600));
    }
    process.exit(1);
  });
  for (const p of [kunle, ama]) {
    const won = (p.name === "kunle") === kunleWon;
    await p.page.getByText(won ? "You won" : "You lost").waitFor({ timeout: 60_000 });
  }
  log("both phones agree on the result", kunleWon ? "Kunle won" : "Ama won");
  await kunle.page.screenshot({ path: "e2e/out/phone-free-kunle.png" });
  await ama.page.screenshot({ path: "e2e/out/phone-free-ama.png" });
} else {
  await Promise.all([readyNode(kunle, true), readyNode(ama, true)]);
  for (const winner of ["black", "white"]) {
    await challenge(kunle, ama, "10 CKB");
    await accept(ama, "Accept, play for 10 CKB");
    await Promise.all(
      [kunle, ama].map((p) =>
        p.page.getByText("Bounty locked on Fiber").first().waitFor({ timeout: 300_000 }),
      ),
    );
    log("bounty locked phone to phone (hold invoice on Ama's node)");
    const { kunleWon } = await playMate(kunle, ama, winner);
    const expect = kunleWon
      ? /came back to you|went back to the challenger/
      : /is yours|went to the winner/;
    await Promise.all(
      [kunle, ama].map((p) => p.page.getByText(expect).first().waitFor({ timeout: 300_000 })),
    );
    log(
      kunleWon
        ? "challenger won: Ama's node cancelled, Kunle refunded"
        : "opponent won: referee released the preimage, Ama settled",
    );
    await kunle.page.screenshot({ path: `e2e/out/phone-paid-${winner}-kunle.png` });
    await ama.page.screenshot({ path: `e2e/out/phone-paid-${winner}-ama.png` });
  }
}

// Stop the nodes cleanly so channel state is saved.
for (const p of [kunle, ama]) await p.context.close();
log("done", `${((Date.now() - started) / 1000).toFixed(0)} s`);
