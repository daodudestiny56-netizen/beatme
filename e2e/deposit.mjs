/**
 * Deposit through the real UI on CKB testnet: open the deposit screen, send CKB on-chain to the
 * address it shows (from the treasury, standing in for the public faucet), and wait for it to be
 * credited into the game wallet over Fiber.
 *
 * Needs Fiber nodes, PostgreSQL, the API server (with a treasury key) and `vite preview`.
 *   node e2e/deposit.mjs [baseUrl]
 */
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { BASE, CKB, launch, log, player, signIn, wallet } from "./lib.mjs";

const DEPOSIT = 100n;
const started = Date.now();
const browser = await launch();
const p = await player(browser, "challenger");
await signIn(p);

const before = BigInt((await wallet(p)).available);
await p.page.getByRole("link", { name: "Wallet" }).last().click();
await p.page.getByRole("button", { name: "Deposit", exact: true }).click();
const dialog = p.page.getByRole("dialog");
await dialog.getByText("Your deposit address", { exact: true }).waitFor();
const address = (await dialog.locator("p.font-mono").textContent()).trim();
const pendingBefore = BigInt(
  (await (await p.page.request.get(`${BASE}/api/wallet/deposit`)).json()).deposit.pending,
);
log("deposit address shown", `${address.slice(0, 24)}…`);

// Run the send script with Node directly (no shell, so the address is never re-parsed).
const server = new URL("../apps/server/", import.meta.url);
const out = execFileSync(
  process.execPath,
  [
    fileURLToPath(new URL("node_modules/tsx/dist/cli.mjs", server)),
    "scripts/send-testnet.ts",
    address,
    String(DEPOSIT),
  ],
  { encoding: "utf8", cwd: fileURLToPath(server) },
);
log("sent on-chain to the deposit address", out.trim().split("\n")[0].slice(0, 20) + "…");

// Credited (wallet up) plus whatever did not fit yet (pending) must add up to the deposit.
const deadline = Date.now() + 180_000;
let credited;
let pending;
for (;;) {
  credited = BigInt((await wallet(p)).available) - before;
  const info = await (await p.page.request.get(`${BASE}/api/wallet/deposit`)).json();
  pending = BigInt(info.deposit.pending) - pendingBefore;
  if (credited + pending === DEPOSIT * CKB && credited > 0n) break;
  if (Date.now() > deadline) {
    throw new Error(`deposit not credited: credited ${credited}, pending ${pending}`);
  }
  await new Promise((r) => setTimeout(r, 3000));
}
log(
  "credited into the game wallet over Fiber",
  `+${credited / CKB} CKB, pending ${pending / CKB} CKB`,
);

await dialog
  .getByRole("button", { name: "Close" })
  .click()
  .catch(() => undefined);
await p.page.keyboard.press("Escape");
await p.page.getByText("Deposit", { exact: true }).first().waitFor();
await p.page.screenshot({ path: "e2e/out/deposit.png" });
await browser.close();
console.log(`\nDeposit flow passed in ${((Date.now() - started) / 1000).toFixed(1)} s`);
