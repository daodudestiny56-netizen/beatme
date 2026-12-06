import { useEffect } from "react";
import { Link } from "wouter";

import { pageTitle } from "../title.js";
import { Badge } from "../ui/Badge.js";
import { LogoMark } from "../ui/Logo.js";

/**
 * Where the installed app opens. The Games and Wallet tabs are built in Session 19; until then
 * this screen says so plainly instead of pretending.
 */
export function AppHome() {
  useEffect(() => {
    document.title = pageTitle("Games");
  }, []);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-center">
      <LogoMark size={64} />
      <h1 className="mt-8 text-3xl font-semibold text-ink-50">You&apos;re in.</h1>
      <p className="mt-4 leading-relaxed text-ink-300">
        BeatMe is installed. The Games and Wallet tabs are being built right now and land in the
        next update, which installs itself automatically.
      </p>
      <div className="mt-6">
        <Badge tone="cream" dot>
          Coming next
        </Badge>
      </div>
      <Link
        href="/"
        className="mt-10 text-sm text-ink-400 underline-offset-4 hover:text-ink-50 hover:underline"
      >
        Back to the overview
      </Link>
    </main>
  );
}
