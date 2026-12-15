/**
 * Prints the lines the API server's .env needs to reach these nodes:
 *   pnpm fiber server-env
 */
import { NODES, rpcUrl } from "../config.js";

const wallets = NODES.filter((n) => n.role === "wallet");
const shop = NODES.find((n) => n.role === "merchant");
const hub = NODES.find((n) => n.role === "hub");
if (!hub) throw new Error("No hub node configured");
console.log(`HUB_RPC_URL=${rpcUrl(hub)}`);
console.log(`WALLET_NODES=${wallets.map((n) => `${n.name}=${rpcUrl(n)}`).join(",")}`);
if (!shop) throw new Error("No merchant node configured");
console.log(`SHOP_FIBER_RPC_URL=${rpcUrl(shop)}`);
