import { GAMES, formatCkb, isFreePlay, type Bounty } from "@beatme/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";

import { api } from "../api/client.js";
import { useBounty, useMe } from "../api/queries.js";
import { Button } from "../ui/Button.js";
import { Amount, Avatar, ErrorNote, Spinner, StatusPill } from "../ui/kit.js";
import { FiberReceipt } from "./FiberReceipt.js";

const shareUrl = (bounty: Bounty) => `${location.origin}/app/b/${bounty.id}`;

function ShareBox({ bounty }: { bounty: Bounty }) {
  const [copied, setCopied] = useState(false);
  const url = shareUrl(bounty);
  const game = GAMES[bounty.gameId].name;
  const text = isFreePlay(bounty)
    ? `Play me at ${game} on BeatMe`
    : `Beat me at ${game} and win ${formatCkb(bounty.amount)} CKB on BeatMe`;
  return (
    <div className="surface p-5">
      <p className="text-sm text-ink-300">Send this link. The first person to accept plays you.</p>
      <p className="mt-3 truncate rounded-md border border-white/10 bg-ink-900 px-3 py-2.5 font-mono text-xs text-ink-200">
        {url}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          onClick={() => {
            void navigator.clipboard.writeText(url).then(() => setCopied(true));
          }}
        >
          {copied ? "Copied" : "Copy link"}
        </Button>
        <a
          className="inline-flex h-11 items-center rounded-full border border-white/[0.13] bg-ink-850 px-5 text-sm font-semibold text-ink-50 hover:border-white/30"
          href={`https://wa.me/?text=${encodeURIComponent(`${text}: ${url}`)}`}
          target="_blank"
          rel="noreferrer"
        >
          WhatsApp
        </a>
        {"share" in navigator && (
          <Button
            variant="ghost"
            onClick={() =>
              void navigator.share({ title: "BeatMe", text, url }).catch(() => undefined)
            }
          >
            More…
          </Button>
        )}
      </div>
    </div>
  );
}

const LOCK_STEPS = [
  "Accepting the challenge",
  "Creating the hold invoice",
  "Locking the bounty on Fiber",
];

function LockingSteps() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setStep((s) => Math.min(s + 1, LOCK_STEPS.length - 1)), 600);
    return () => clearInterval(timer);
  }, []);
  return (
    <ol className="space-y-2">
      {LOCK_STEPS.map((label, i) => (
        <li
          key={label}
          className={`flex items-center gap-3 text-sm ${i <= step ? "text-ink-100" : "text-ink-500"}`}
        >
          {i < step ? (
            <span className="flex size-5 items-center justify-center rounded-full bg-mint text-[11px] font-bold text-ink-950">
              ✓
            </span>
          ) : i === step ? (
            <Spinner className="size-5 text-mint" />
          ) : (
            <span className="size-5 rounded-full border border-white/15" />
          )}
          {label}
        </li>
      ))}
    </ol>
  );
}

export function BountyPage({ id }: { id: string }) {
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const me = useMe();
  const query = useBounty(id);
  const bounty = query.data;

  const accept = useMutation({
    mutationFn: () => api("acceptBounty", { params: { id } }),
    onSuccess: ({ bounty: accepted }) => {
      queryClient.setQueryData(["bounty", id], accepted);
      void queryClient.invalidateQueries({ queryKey: ["bounties"] });
      if (accepted.gameRoomId) navigate(`/g/${accepted.gameRoomId}`);
    },
    onError: () => void queryClient.invalidateQueries({ queryKey: ["bounty", id] }),
  });
  const cancel = useMutation({
    mutationFn: () => api("cancelBounty", { params: { id } }),
    onSuccess: ({ bounty: cancelled }) => queryClient.setQueryData(["bounty", id], cancelled),
  });

  const meId = me.data?.id;
  const isChallenger = bounty?.challenger.id === meId;
  const isPlayer = isChallenger || bounty?.opponent?.id === meId;

  // The game started (someone accepted our challenge): take the challenger there.
  useEffect(() => {
    if (
      bounty?.gameRoomId &&
      isPlayer &&
      ["locked", "in_game", "accepted"].includes(bounty.status)
    ) {
      navigate(`/g/${bounty.gameRoomId}`);
    }
  }, [bounty?.gameRoomId, bounty?.status, isPlayer, navigate]);

  if (query.isPending) return <Spinner className="size-6 text-ink-400" />;
  if (!bounty) return <ErrorNote error={query.error} />;

  const game = GAMES[bounty.gameId];
  const free = isFreePlay(bounty);

  return (
    <div className="space-y-6">
      <Link href="/" className="text-sm text-ink-400 hover:text-ink-50">
        ← Games
      </Link>

      <section className="surface relative overflow-hidden p-6 text-center">
        <div
          className="absolute -top-24 left-1/2 size-64 -translate-x-1/2 rounded-full bg-mint/10 blur-3xl"
          aria-hidden
        />
        <div className="relative">
          <div className="flex justify-center">
            <StatusPill status={bounty.status} />
          </div>
          <p className="eyebrow mt-5 text-mint">{game.name}</p>
          <p className="mt-3 font-display text-5xl font-medium tracking-[-0.04em] text-ink-50">
            <Amount shannons={bounty.amount} />
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            <Avatar name={bounty.challenger.displayName} id={bounty.challenger.id} size={32} />
            <p className="text-ink-300">
              {isChallenger ? (
                "Your challenge"
              ) : (
                <>
                  Challenge from{" "}
                  <span className="text-ink-100">{bounty.challenger.displayName}</span>
                </>
              )}
            </p>
          </div>
        </div>
      </section>

      {bounty.status === "posted" && isChallenger && (
        <>
          <ShareBox bounty={bounty} />
          <div className="flex items-center justify-between text-sm text-ink-400">
            <span className="flex items-center gap-2">
              <Spinner className="size-4" /> Waiting for an opponent…
            </span>
            <Button variant="ghost" onClick={() => cancel.mutate()} disabled={cancel.isPending}>
              Cancel challenge
            </Button>
          </div>
          <ErrorNote error={cancel.error} />
        </>
      )}

      {bounty.status === "posted" && !isChallenger && (
        <section className="space-y-4">
          <ul className="space-y-2 text-sm text-ink-300">
            {!free && (
              <li>
                • Win and the <span className="text-ink-50">{formatCkb(bounty.amount)} CKB</span>{" "}
                bounty is paid to you over Fiber in seconds.
              </li>
            )}
            <li>• You risk nothing: only the challenger put CKB down.</li>
            <li>
              •{" "}
              {game.clock.initialMs / 60_000 >= 1
                ? `${game.clock.initialMs / 60_000} minutes`
                : `${game.clock.initialMs / 1000} seconds`}{" "}
              each on the clock. Leaving for 60 seconds forfeits.
            </li>
          </ul>
          {accept.isPending ? (
            <div className="surface p-5">
              <LockingSteps />
            </div>
          ) : (
            <Button size="lg" className="w-full" onClick={() => accept.mutate()}>
              {free ? "Accept and play" : `Accept and play for ${formatCkb(bounty.amount)} CKB`}
            </Button>
          )}
          <ErrorNote error={accept.error} />
        </section>
      )}

      {bounty.gameRoomId && isPlayer && (
        <Button size="lg" className="w-full" onClick={() => navigate(`/g/${bounty.gameRoomId}`)}>
          {["paid", "released", "finished"].includes(bounty.status)
            ? "View the game"
            : "Go to the game"}
        </Button>
      )}

      {!free && <FiberReceipt bountyId={bounty.id} />}

      {["cancelled", "lock_failed"].includes(bounty.status) && (
        <p className="text-center text-sm text-ink-400">
          {bounty.status === "cancelled"
            ? "This challenge was cancelled or expired. No CKB moved."
            : "The bounty couldn't be locked, so nothing was taken. Try a new challenge."}
        </p>
      )}
    </div>
  );
}
