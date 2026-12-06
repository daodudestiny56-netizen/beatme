/**
 * Sign-in: a wallet signs the server's one-time message and the server sets a session cookie.
 * Two wallets are offered:
 * - JoyID, the passkey wallet most players will use;
 * - a test wallet: a CKB key generated and kept in this browser, so you can play a second
 *   account in another browser profile. Testnet only.
 */
import type { ccc } from "@ckb-ccc/core";

import { api } from "../api/client.js";

const TEST_KEY = "beatme.testWalletKey";

// The CKB SDK is only needed while signing in, so it loads on demand.
const loadCcc = () => import("@ckb-ccc/core").then((m) => m.ccc);
let client: ccc.Client | undefined;
const testnet = async () => (client ??= new (await loadCcc()).ClientPublicTestnet());

async function signInWith(signer: ccc.Signer) {
  const address = await signer.getRecommendedAddress();
  const { message } = await api("authChallenge");
  const signature = await signer.signMessage(message);
  return api("authJoyId", {
    body: {
      address,
      message,
      signature: {
        signature: signature.signature,
        identity: signature.identity,
        signType: signature.signType,
      },
    },
  });
}

export async function signInWithJoyId() {
  // Loaded on demand: the JoyID SDK is only needed on this screen.
  const { JoyId } = await import("@ckb-ccc/joy-id");
  const signer = new JoyId.CkbSigner(
    await testnet(),
    "BeatMe",
    `${location.origin}/icons/icon-192.png`,
  );
  await signer.connect();
  return signInWith(signer);
}

export async function signInWithTestWallet() {
  let key = localStorage.getItem(TEST_KEY);
  if (!key) {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    key = `0x${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
    localStorage.setItem(TEST_KEY, key);
  }
  const { SignerCkbPrivateKey } = await loadCcc();
  return signInWith(new SignerCkbPrivateKey(await testnet(), key));
}

export const signOut = () => api("authLogout");
