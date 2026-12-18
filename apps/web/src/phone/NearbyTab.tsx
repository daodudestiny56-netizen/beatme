/** "Near you": share a rough location, see who's around and online, and challenge them. */
import { useState } from "react";
import { Link } from "wouter";

import { useMessages } from "../i18n/I18n.js";
import { Button } from "../ui/Button.js";
import { Avatar, EmptyState } from "../ui/kit.js";
import { ChallengeSheet } from "./ChallengeSheet.js";
import { InviteBuilder } from "./InvitePage.js";
import { ckb, useNostr } from "./hooks.js";
import { setName, shareLocation, stopSharingLocation, type SeenPlayer } from "./nostr.js";

function PlayerRow({ player, onChallenge }: { player: SeenPlayer; onChallenge: () => void }) {
  const m = useMessages();
  const t = m.phone.nearby;
  const canReceive = BigInt(player.canReceive);
  return (
    <li className="surface surface-lift flex items-center gap-3 rounded-lg p-3">
      <Avatar name={player.name} id={player.pubkey} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 truncate font-semibold text-ink-50">
          <span className="truncate">{player.name}</span>
          {player.nearby && (
            <span className="shrink-0 rounded-full bg-mint/10 px-2 py-0.5 text-[11px] font-semibold text-mint">
              {t.nearTag}
            </span>
          )}
        </p>
        <p className="truncate text-sm text-ink-400">
          {canReceive > 0n ? t.upTo(ckb(canReceive)) : t.freeOnly}
        </p>
      </div>
      <Button variant="secondary" onClick={onChallenge}>
        {t.challenge}
      </Button>
    </li>
  );
}

export function NearbyTab() {
  const m = useMessages();
  const t = m.phone.nearby;
  const nostr = useNostr();
  const [target, setTarget] = useState<SeenPlayer | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  const near = nostr.players.filter((p) => p.nearby);
  const online = nostr.players.filter((p) => !p.nearby);
  const locationNote = {
    off: null,
    asking: t.asking,
    on: t.on,
    denied: t.denied,
    unavailable: t.unavailable,
  }[nostr.location];

  return (
    <div className="space-y-8">
      <section className="surface rounded-xl p-5">
        <p className="eyebrow text-mint">Start here</p>
        <h2 className="mt-2 font-display text-2xl font-semibold text-ink-50">Pick a way to play</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-300">
          You do not need a wallet or technical setup to play your first game.
        </p>
        <div className="mt-5 grid gap-2 sm:grid-cols-3">
          <Link
            href="/practice"
            className="rounded-lg bg-mint px-4 py-3 text-center font-semibold text-ink-950"
          >
            Play now
            <span className="mt-1 block text-xs font-normal text-ink-800">
              Practice free against BeatMe
            </span>
          </Link>
          <a
            href="#challenge-anyone"
            className="rounded-lg border border-white/15 px-4 py-3 text-center font-semibold text-ink-50 hover:border-mint/50"
          >
            Challenge a friend
            <span className="mt-1 block text-xs font-normal text-ink-400">
              Share a one-hour game link
            </span>
          </a>
          <a
            href="#find-nearby"
            className="rounded-lg border border-white/15 px-4 py-3 text-center font-semibold text-ink-50 hover:border-mint/50"
          >
            Find someone nearby
            <span className="mt-1 block text-xs font-normal text-ink-400">
              Play with someone on BeatMe
            </span>
          </a>
        </div>
      </section>
      <section id="find-nearby" className="surface relative overflow-hidden p-6">
        <div
          className="absolute -top-20 -right-16 size-56 rounded-full bg-mint/10 blur-3xl"
          aria-hidden
        />
        <div className="relative">
          <h1 className="font-display text-2xl font-semibold text-ink-50">{t.title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-300">{t.intro}</p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {nostr.location === "on" ? (
              <Button variant="ghost" onClick={stopSharingLocation}>
                {t.stop}
              </Button>
            ) : (
              <Button onClick={shareLocation} disabled={nostr.location === "asking"}>
                {t.share}
              </Button>
            )}
          </div>
          {locationNote && <p className="mt-3 text-sm text-ink-200">{locationNote}</p>}
          <p className="mt-3 text-xs text-ink-500">{t.privacy}</p>
        </div>
      </section>
      <div id="challenge-anyone">
        <InviteBuilder />
      </div>

      <section className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-ink-400">
        <Link className="text-mint" href="/practice">
          {m.phone.practice.title}
        </Link>
        <a
          className="text-mint"
          href="https://drive.google.com/file/d/1ctTDj73i0odsWHDtMR8Y4S5tT0tuH7BU/view?usp=sharing"
          target="_blank"
          rel="noreferrer"
        >
          Watch demo
        </a>
        {editing ? (
          <form
            className="flex w-full gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const name = draft.trim();
              if (name.length >= 2) setName(name.slice(0, 24));
              setEditing(false);
            }}
          >
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={24}
              autoFocus
              aria-label={t.youAppearAs}
              className="h-11 min-w-0 flex-1 rounded-md border border-white/10 bg-ink-900 px-3 font-semibold text-ink-50 outline-none focus:border-mint"
            />
            <Button type="submit">{t.save}</Button>
          </form>
        ) : (
          <>
            <span>
              {t.youAppearAs} <span className="font-semibold text-ink-100">{nostr.name}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setDraft(nostr.name);
                setEditing(true);
              }}
              className="font-semibold text-mint hover:underline"
            >
              {t.rename}
            </button>
          </>
        )}
      </section>

      {nostr.cell && (
        <section>
          <h2 className="eyebrow text-ink-400">{t.nearHeading}</h2>
          {near.length === 0 ? (
            <div className="mt-3">
              <EmptyState title={t.noneNear} />
            </div>
          ) : (
            <ul className="mt-3 space-y-2">
              {near.map((player) => (
                <PlayerRow
                  key={player.pubkey}
                  player={player}
                  onChallenge={() => setTarget(player)}
                />
              ))}
            </ul>
          )}
        </section>
      )}

      <section>
        <h2 className="eyebrow text-ink-400">{t.onlineHeading}</h2>
        {online.length === 0 ? (
          <div className="mt-3">
            <EmptyState title={t.noneOnline} />
          </div>
        ) : (
          <ul className="mt-3 space-y-2">
            {online.map((player) => (
              <PlayerRow
                key={player.pubkey}
                player={player}
                onChallenge={() => setTarget(player)}
              />
            ))}
          </ul>
        )}
      </section>

      <ChallengeSheet player={target} onClose={() => setTarget(null)} />
    </div>
  );
}
