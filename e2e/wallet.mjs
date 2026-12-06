/**
 * The wallet through the real UI: claim test CKB over Fiber, then withdraw on-chain to the
 * signed-in address, and confirm the withdrawal transaction exists on CKB testnet.
 *
 * Needs Fiber nodes, PostgreSQL, the API server (with a treasury key) and `vite preview`.
 *   node e2e/wallet.mjs [baseUrl]
 */
import { CKB, launch, log, player, signIn, wallet } from "./lib.mjs";

const CKB_RPC = process.env.CKB_RPC_URL ?? "https://testnet.ckb.dev/rpc";
const WITHDRAW = 61n;
const started = Date.now();
const browser = await launch();
const p = await player(browser, "opponent");
await signIn(p);

// 1. Faucet: 100 test CKB arrive over Fiber.
const start = BigInt((await wallet(p)).available);
await p.page.getByRole("link", { name: "Wallet" }).last().click();
await p.page.getByRole("button", { name: "Claim test CKB" }).click();
// One claim an hour per player: a rerun within the hour sees the cooldown instead.
const claimed = p.page.getByText("100 test CKB added over Fiber");
const cooldown = p.page.getByText(/You can claim test CKB again in \d+ minutes/);
await claimed.or(cooldown).waitFor({ timeout: 60_000 });
const afterFaucet = BigInt((await wallet(p)).available);
if (await claimed.isVisible()) {
  if (afterFaucet - start !== 100n * CKB) throw new Error(`faucet added ${afterFaucet - start}`);
  log("claimed test CKB over Fiber", `${start / CKB} -> ${afterFaucet / CKB} CKB`);
} else {
  if (afterFaucet !== start) throw new Error("a refused claim changed the balance");
  log("faucet cooldown enforced (claimed within the last hour)", `${start / CKB} CKB unchanged`);
}

// 2. Withdraw: off-chain to the hub, then on-chain from the treasury to the user's address.
await p.page.getByRole("button", { name: "Withdraw", exact: true }).click();
await p.page.getByLabel("Amount in CKB").fill(String(WITHDRAW));
await p.page.getByRole("dialog").getByRole("button", { name: "Withdraw", exact: true }).click();
await p.page.getByRole("dialog").waitFor({ state: "hidden", timeout: 120_000 });
const afterWithdraw = BigInt((await wallet(p)).available);
if (afterFaucet - afterWithdraw !== WITHDRAW * CKB) {
  throw new Error(`withdrawal took ${afterFaucet - afterWithdraw}`);
}
log("withdrew on-chain", `${afterFaucet / CKB} -> ${afterWithdraw / CKB} CKB`);

// 3. The history row links to the transaction; it must exist on CKB testnet.
const link = p.page.getByRole("link", { name: "explorer" }).first();
await link.waitFor();
const txHash = (await link.getAttribute("href")).split("/").pop();
const rpc = await fetch(CKB_RPC, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ id: 1, jsonrpc: "2.0", method: "get_transaction", params: [txHash] }),
});
const status = (await rpc.json()).result?.tx_status?.status;
if (!["pending", "proposed", "committed"].includes(status)) {
  throw new Error(`withdrawal ${txHash} is ${status ?? "unknown"} on testnet`);
}
log("withdrawal is on CKB testnet", `${txHash.slice(0, 18)}… ${status}`);

await p.page.screenshot({ path: "e2e/out/wallet.png" });
await browser.close();
console.log(`\nWallet flow passed in ${((Date.now() - started) / 1000).toFixed(1)} s`);
