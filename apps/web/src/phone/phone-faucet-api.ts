import { PHONE_FAUCET_AMOUNT_CKB } from "@beatme/shared";

import { api, ApiError } from "../api/client.js";
import { OPEN_NEEDS } from "./config.js";
import { signPhoneFaucetClaim } from "./nostr.js";

const CONSENT_KEY = "beatme.phone.auto-funding-enabled.v1";
const configuredApi: unknown = import.meta.env.VITE_PHONE_FAUCET_API_URL;
export const PHONE_FAUCET_API_BASE =
  typeof configuredApi === "string" && configuredApi.trim()
    ? configuredApi.trim()
    : import.meta.env.DEV
      ? "/api"
      : null;

export type AutoFundingStatus =
  "idle" | "claiming" | "funded" | "pending" | "not-configured" | "error";

interface AutoFundingSnapshot {
  enabled: boolean;
  status: AutoFundingStatus;
  txHash: string | null;
  message: string | null;
}

function readEnabled(): boolean {
  try {
    return localStorage.getItem(CONSENT_KEY) === "1";
  } catch {
    return false;
  }
}

let snapshot: AutoFundingSnapshot = {
  enabled: readEnabled(),
  status: "idle",
  txHash: null,
  message: null,
};
const listeners = new Set<() => void>();
const attemptedAddresses = new Set<string>();

function update(patch: Partial<AutoFundingSnapshot>) {
  snapshot = { ...snapshot, ...patch };
  for (const listener of listeners) listener();
}

export const autoFundingStore = {
  get: () => snapshot,
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};

export function setAutoFundingEnabled(enabled: boolean): boolean {
  try {
    localStorage.setItem(CONSENT_KEY, enabled ? "1" : "0");
  } catch {
    if (enabled) return false;
  }
  update({
    enabled,
    ...(enabled ? {} : { status: "idle", txHash: null, message: null }),
  });
  return true;
}

export async function automaticallyFundPhoneNode(
  address: string,
  onchainBalance: bigint,
): Promise<void> {
  if (!snapshot.enabled || onchainBalance >= OPEN_NEEDS) return;
  const key = address.toLowerCase();
  if (attemptedAddresses.has(key)) return;
  attemptedAddresses.add(key);

  if (!PHONE_FAUCET_API_BASE) {
    update({
      status: "not-configured",
      message: "Automatic funding is unavailable on this deployment.",
    });
    return;
  }

  update({ status: "claiming", message: null, txHash: null });
  try {
    const body = {
      address,
      event: signPhoneFaucetClaim(address),
    };
    const response = await api("phoneFaucetClaim", { body }, PHONE_FAUCET_API_BASE);
    update({
      status: response.claim.status === "succeeded" ? "funded" : "pending",
      txHash: response.claim.txHash,
      message:
        response.claim.status === "succeeded"
          ? `${PHONE_FAUCET_AMOUNT_CKB} test CKB sent to this node.`
          : "The funding request is still processing. Check your node balance shortly.",
    });
  } catch (error) {
    update({
      status: "error",
      txHash: null,
      message:
        error instanceof ApiError
          ? error.message
          : "Automatic funding failed. Check your node balance before retrying.",
    });
  }
}
