/**
 * Prints the testnet address of TREASURY_PRIVATE_KEY, the wallet that pays withdrawals and
 * receives swept deposits, so it can be funded from the faucet:
 *   node --env-file=.env --import tsx scripts/treasury-address.ts
 * Never prints the key itself.
 */
import { ccc } from "@ckb-ccc/core";

const key = process.env.TREASURY_PRIVATE_KEY?.trim();
if (!key) {
  console.error("TREASURY_PRIVATE_KEY is not set: withdrawals and deposits are switched off.");
  process.exit(1);
}
const signer = new ccc.SignerCkbPrivateKey(new ccc.ClientPublicTestnet(), key);
console.log(await signer.getRecommendedAddress());
process.exit(0);
