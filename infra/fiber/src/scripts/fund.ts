/**
 * Tops up every node from the treasury so it holds `requiredFunding(node)` on-chain,
 * in a single transaction, then waits for it to be committed.
 */
import { readFileSync } from "node:fs";

import { addressOf, balanceOf, formatCkb, testnet, transfer } from "../ckb.js";
import { NODES, TREASURY_KEY_FILE, nodeAddress, requiredFunding } from "../config.js";

const treasuryKey = readFileSync(TREASURY_KEY_FILE, "utf8").trim();
const treasuryAddress = await addressOf(treasuryKey);

const outputs: { name: string; address: string; amount: bigint }[] = [];
for (const node of NODES) {
  const address = nodeAddress(node);
  const missing = requiredFunding(node) - (await balanceOf(address));
  if (missing > 0n) outputs.push({ name: node.name, address, amount: missing });
}

if (outputs.length === 0) {
  console.log("Every node is already funded.");
  process.exit(0);
}

const needed = outputs.reduce((sum, o) => sum + o.amount, 0n);
const available = await balanceOf(treasuryAddress);
if (available < needed + 100_000_000n) {
  console.error(
    `Treasury has ${formatCkb(available)} but needs ${formatCkb(needed)} plus fees.\n` +
      `Claim testnet CKB at https://faucet.nervos.org for:\n  ${treasuryAddress}`,
  );
  process.exit(1);
}

for (const o of outputs) console.log(`  ${o.name.padEnd(10)} +${formatCkb(o.amount)}`);
const txHash = await transfer(treasuryKey, outputs);
console.log(`Sent ${txHash}\nWaiting for the transaction to be committed...`);
await testnet().waitTransaction(txHash, 0, 5 * 60_000);
console.log("Funded.");
process.exit(0);
