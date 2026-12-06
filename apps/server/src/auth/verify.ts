/**
 * Proves that whoever signed a sign-in message owns the CKB address they claim. Two checks:
 *   1. the signature is valid for the signer's identity (CCC verifies it), and
 *   2. that identity owns the address: derived locally for CKB secp256k1 keys, or confirmed by
 *      JoyID's credential API for JoyID passkeys (main and sub keys).
 * A valid signature alone is not enough: anyone can sign with their own key and claim your address.
 */
import { ccc } from "@ckb-ccc/core";
import { verifyCredential } from "@joyid/ckb";
import { z } from "zod";

export interface SignedMessage {
  address: string;
  message: string;
  signature: { signature: string; identity: string; signType: string };
}

/** Asks JoyID whether a passkey public key belongs to an address. Injected so tests need no network. */
export type JoyIdCredentialCheck = (input: {
  pubkey: string;
  address: string;
  keyType: string;
}) => Promise<boolean>;

const JoyIdIdentitySchema = z.object({
  publicKey: z.string().min(1),
  keyType: z.enum(["main_key", "sub_key", "main_session_key", "sub_session_key"]),
});

/** JoyID's own server-side check (GET {server}/credentials/{address}). */
export function joyIdCredentialCheck(serverUrl: string): JoyIdCredentialCheck {
  return ({ pubkey, address, keyType }) =>
    verifyCredential(
      {
        pubkey,
        address,
        keyType: keyType as "main_key",
        // 64-byte keys are P-256 (ES256); longer ones are RSA (RS256), as CCC decides.
        alg: pubkey.length === 128 ? -7 : -257,
      },
      serverUrl,
    );
}

let testnetClient: ccc.Client | undefined;
const client = () => (testnetClient ??= new ccc.ClientPublicTestnet());

async function sameLock(a: string, b: string): Promise<boolean> {
  try {
    const [left, right] = await Promise.all([
      ccc.Address.fromString(a, client()),
      ccc.Address.fromString(b, client()),
    ]);
    return left.script.eq(right.script);
  } catch {
    return false;
  }
}

export async function verifySignedMessage(
  input: SignedMessage,
  checkJoyIdCredential: JoyIdCredentialCheck,
): Promise<boolean> {
  const { address, message, signature } = input;
  const signType = signature.signType as ccc.SignerSignType;
  if (signType !== ccc.SignerSignType.JoyId && signType !== ccc.SignerSignType.CkbSecp256k1) {
    return false; // Only JoyID and plain CKB keys are supported for now.
  }

  let valid: boolean;
  try {
    valid = await ccc.Signer.verifyMessage(
      message,
      new ccc.Signature(signature.signature, signature.identity, signType),
    );
  } catch {
    return false;
  }
  if (!valid) return false;

  if (signType === ccc.SignerSignType.CkbSecp256k1) {
    // The identity is the compressed public key; its address is the default secp256k1 lock.
    const derived = await ccc.Address.fromKnownScript(
      client(),
      ccc.KnownScript.Secp256k1Blake160,
      ccc.hashCkb(signature.identity).slice(0, 42),
    );
    return sameLock(derived.toString(), address);
  }

  const identity = JoyIdIdentitySchema.safeParse(safeJson(signature.identity));
  if (!identity.success) return false;
  return checkJoyIdCredential({
    pubkey: identity.data.publicKey,
    address,
    keyType: identity.data.keyType,
  }).catch(() => false);
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
