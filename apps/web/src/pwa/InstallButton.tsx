import { useState } from "react";

import { useMessages } from "../i18n/I18n.js";
import { Button, ButtonLink } from "../ui/Button.js";
import { useInstall } from "./install.js";
import { APP_PATH } from "../app-path.js";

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
  const m = useMessages();
  const t = m.landing.installButton;
  const { mode, install } = useInstall();
  const [showSteps, setShowSteps] = useState(false);

  if (mode === "installed") {
    return (
      <ButtonLink href={APP_PATH} size={size}>
        {t.openBeatMe}
      </ButtonLink>
    );
  }

  if (mode === "prompt") {
    return (
      <Button size={size} onClick={() => void install()}>
        {t.install}
      </Button>
    );
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <Button size={size} onClick={() => setShowSteps((open) => !open)} aria-expanded={showSteps}>
        {t.install}
      </Button>
      {showSteps && (
        <div className="surface max-w-sm p-4 text-sm text-ink-200" role="note">
          {mode === "ios" ? (
            <ol className="list-decimal space-y-1.5 pl-4">
              <li>
                {t.ios.step1Before} <ShareIcon />{" "}
                <strong className="text-ink-50">{t.ios.share}</strong> {t.ios.step1After}
              </li>
              <li>
                {t.ios.step2Before} <strong className="text-ink-50">{t.ios.addToHome}</strong>
                {t.ios.step2After}
              </li>
              <li>{t.ios.step3}</li>
            </ol>
          ) : (
            <p>
              {t.other.before} <strong className="text-ink-50">{t.other.installApp}</strong>{" "}
              {t.other.or} <strong className="text-ink-50">{t.other.addToHome}</strong>
              {t.other.after}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
