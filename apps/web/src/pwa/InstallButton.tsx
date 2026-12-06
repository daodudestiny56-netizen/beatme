import { useState } from "react";

import { Button, ButtonLink } from "../ui/Button.js";
import { useInstall } from "./install.js";

function ShareIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="inline size-4 align-[-3px]"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden
    >
      <path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
    </svg>
  );
}

/** One button that does the right thing on every device. */
export function InstallButton({ size = "lg" }: { size?: "md" | "lg" }) {
  const { mode, install } = useInstall();
  const [showSteps, setShowSteps] = useState(false);

  if (mode === "installed") {
    return (
      <ButtonLink href="/app" size={size}>
        Open BeatMe
      </ButtonLink>
    );
  }

  if (mode === "prompt") {
    return (
      <Button size={size} onClick={() => void install()}>
        Install the app
      </Button>
    );
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <Button size={size} onClick={() => setShowSteps((open) => !open)} aria-expanded={showSteps}>
        Install the app
      </Button>
      {showSteps && (
        <div className="surface max-w-sm p-4 text-sm text-ink-200" role="note">
          {mode === "ios" ? (
            <ol className="list-decimal space-y-1.5 pl-4">
              <li>
                Tap <ShareIcon /> <strong className="text-ink-50">Share</strong> in Safari&apos;s
                toolbar.
              </li>
              <li>
                Choose <strong className="text-ink-50">Add to Home Screen</strong>.
              </li>
              <li>Open BeatMe from your home screen: it runs full screen, like an app.</li>
            </ol>
          ) : (
            <p>
              Open your browser&apos;s menu and choose{" "}
              <strong className="text-ink-50">Install app</strong> or{" "}
              <strong className="text-ink-50">Add to Home screen</strong>. Chrome, Edge and Samsung
              Internet support it.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
