import { PHONE_GAMES, type PhoneGameId } from "@beatme/p2p";
import { GAMES } from "@beatme/shared";
import { useMemo, useState } from "react";
import { useLocation } from "wouter";

import { useMessages } from "../i18n/I18n.js";
import { Button } from "../ui/Button.js";
import { ErrorNote } from "../ui/kit.js";
import { sendChallenge } from "./games.js";
import { myPubkey } from "./nostr.js";

const HOUR = 60 * 60;
const validKey = (value: string | null) => value !== null && /^[0-9a-f]{64}$/.test(value);

export function InviteBuilder() {
  const m = useMessages();
  const [game, setGame] = useState<PhoneGameId>("ayo");
  const [copied, setCopied] = useState(false);
  const expires = Math.floor(Date.now() / 1000) + HOUR;
  const link = useMemo(() => {
    const url = new URL("/invite", window.location.origin);
    url.searchParams.set("from", myPubkey);
    url.searchParams.set("game", game);
    url.searchParams.set("expires", String(expires));
    return url.toString();
  }, [game, expires]);
  const share = async () => {
    if (navigator.share) await navigator.share({ title: "BeatMe challenge", url: link });
    else {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    }
  };
  return (
    <section className="surface rounded-xl p-5">
      <h2 className="font-display text-xl text-ink-50">Challenge anyone</h2>
      <p className="mt-2 text-sm text-ink-300">
        Send a free game invitation. This link expires in one hour.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {PHONE_GAMES.map((id) => (
          <button
            key={id}
            onClick={() => setGame(id)}
            className={`rounded-md border px-3 py-2 text-sm ${game === id ? "border-mint text-mint" : "border-white/10 text-ink-200"}`}
          >
            {m.common.games[id].name}
          </button>
        ))}
      </div>
      <Button className="mt-5 w-full" onClick={() => void share()}>
        {copied ? "Link copied" : "Share challenge link"}
      </Button>
    </section>
  );
}

export function InvitePage() {
  const m = useMessages();
  const [, navigate] = useLocation();
  const params = new URLSearchParams(window.location.search);
  const from = params.get("from");
  const game = params.get("game");
  const expires = Number(params.get("expires"));
  const valid =
    validKey(from) &&
    PHONE_GAMES.includes(game as PhoneGameId) &&
    Number.isFinite(expires) &&
    expires > Math.floor(Date.now() / 1000);
  const [error, setError] = useState<unknown>(null);
  const accept = async () => {
    if (!valid || !from) return;
    try {
      const id = await sendChallenge(from, {
        game: game as PhoneGameId,
        clock: GAMES[game as PhoneGameId].clock,
        amount: "0",
      });
      navigate(`/g/${id}`);
    } catch (e) {
      setError(e);
    }
  };
  if (!valid)
    return (
      <section className="surface rounded-xl p-6">
        <h1 className="font-display text-2xl text-ink-50">Challenge expired</h1>
        <p className="mt-2 text-sm text-ink-300">
          This invitation is invalid or older than one hour.
        </p>
      </section>
    );
  return (
    <section className="surface rounded-xl p-6">
      <h1 className="font-display text-2xl text-ink-50">
        You’ve been challenged to {m.common.games[game as PhoneGameId].name}
      </h1>
      <p className="mt-2 text-sm text-ink-300">
        This is a free game invitation. Read the rules before your first move.
      </p>
      <Button className="mt-6 w-full" onClick={() => void accept()}>
        Accept challenge
      </Button>
      <ErrorNote error={error} />
    </section>
  );
}
