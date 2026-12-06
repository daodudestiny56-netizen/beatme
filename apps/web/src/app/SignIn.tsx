import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "wouter";

import { signInWithJoyId, signInWithTestWallet } from "../auth/signIn.js";
import { Badge } from "../ui/Badge.js";
import { Button } from "../ui/Button.js";
import { ErrorNote, Spinner } from "../ui/kit.js";
import { LogoMark } from "../ui/Logo.js";

export function SignIn() {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState<"joyid" | "test" | null>(null);
  const [error, setError] = useState<unknown>(null);

  const run = (kind: "joyid" | "test", signIn: () => Promise<{ me: unknown }>) => async () => {
    setBusy(kind);
    setError(null);
    try {
      const { me } = await signIn();
      queryClient.setQueryData(["me"], me);
    } catch (err) {
      setError(
        err instanceof Error && /reject|cancel|closed/i.test(err.message)
          ? new Error("Sign-in was cancelled.")
          : err,
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <main className="relative mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <div
        className="absolute -top-24 left-1/2 h-72 w-96 -translate-x-1/2 rounded-full bg-mint/10 blur-[100px]"
        aria-hidden
      />
      <div className="animate-rise relative">
        <LogoMark size={56} />
        <h1 className="mt-8 text-4xl font-bold text-ink-50">Play for CKB.</h1>
        <p className="mt-3 text-lg leading-relaxed text-ink-300">
          Sign in with your wallet. Signing only proves it&apos;s yours: it costs nothing and sends
          nothing.
        </p>

        <div className="mt-10 flex flex-col gap-3">
          <Button
            size="lg"
            onClick={() => void run("joyid", signInWithJoyId)()}
            disabled={busy !== null}
          >
            {busy === "joyid" ? <Spinner /> : null}
            Continue with JoyID
          </Button>
          <Button
            variant="secondary"
            size="lg"
            onClick={() => void run("test", signInWithTestWallet)()}
            disabled={busy !== null}
          >
            {busy === "test" ? <Spinner /> : null}
            Use a test wallet
          </Button>
          <ErrorNote error={error} />
        </div>

        <div className="mt-8 space-y-2 text-sm text-ink-400">
          <p>
            <span className="text-ink-200">JoyID</span> is a passkey wallet: no seed phrase, set up
            in seconds.
          </p>
          <p>
            <span className="text-ink-200">Test wallet</span> creates a key that lives only in this
            browser. Use it to try BeatMe, or to play a second account in another browser.
          </p>
        </div>
        <div className="mt-8 flex items-center justify-between">
          <Badge tone="cream" dot>
            Testnet
          </Badge>
          <Link href="~/" className="text-sm text-ink-400 hover:text-ink-50">
            What is BeatMe?
          </Link>
        </div>
      </div>
    </main>
  );
}
