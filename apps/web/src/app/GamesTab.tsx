import {
  GAMES,
  GAME_LIST,
  formatClock,
  isTerminalBountyStatus,
  type Bounty,
  type GameInfo,
} from "@beatme/shared";
import { useState } from "react";
import { Link } from "wouter";

import { useMe, useMyBounties, useOpenBounties } from "../api/queries.js";
import { Badge } from "../ui/Badge.js";
import { Amount, Avatar, EmptyState, Spinner, StatusPill } from "../ui/kit.js";
import { CreateChallenge } from "./CreateChallenge.js";

function BountyRow({ bounty, meId }: { bounty: Bounty; meId: string | undefined }) {
  const other = bounty.challenger.id === meId ? bounty.opponent : bounty.challenger;
  const href =
    bounty.gameRoomId && !isTerminalBountyStatus(bounty.status)
      ? `/g/${bounty.gameRoomId}`
      : `/b/${bounty.id}`;
  return (
    <li>
      <Link href={href} className="surface surface-lift flex items-center gap-3 rounded-lg p-3">
        {other ? (
          <Avatar name={other.displayName} id={other.id} />
        ) : (
          <span className="size-9 rounded-md border border-dashed border-white/15" aria-hidden />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-ink-50">
            {GAMES[bounty.gameId].name}
            <span className="ml-2 text-xs font-normal text-ink-400 tabular-nums">
              {formatClock(bounty.clock)}
            </span>
          </p>
          <p className="truncate text-sm text-ink-400">
            {bounty.challenger.id === meId
              ? other
                ? `vs ${other.displayName}`
                : "Waiting for an opponent"
              : `from ${bounty.challenger.displayName}`}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Amount shannons={bounty.amount} className="font-display font-semibold text-ink-50" />
          <StatusPill status={bounty.status} />
        </div>
      </Link>
    </li>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-9 first:mt-0">
      <h2 className="eyebrow text-ink-400">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function GamesTab() {
  const me = useMe();
  const open = useOpenBounties();
  const mine = useMyBounties();
  const [picked, setPicked] = useState<GameInfo | null>(null);

  const meId = me.data?.id;
  const active = (mine.data ?? []).filter((b) => !isTerminalBountyStatus(b.status));
  const recent = (mine.data ?? []).filter((b) => isTerminalBountyStatus(b.status)).slice(0, 5);
  const others = (open.data ?? []).filter((b) => b.challenger.id !== meId);

  return (
    <>
      <h1 className="text-3xl font-semibold text-ink-50">Play</h1>
      <p className="mt-1 text-ink-400">Pick a game, set a bounty, send the link.</p>

      {active.length > 0 && (
        <Section title="Your games">
          <ul className="space-y-2">
            {active.map((b) => (
              <BountyRow key={b.id} bounty={b} meId={meId} />
            ))}
          </ul>
        </Section>
      )}

      <Section title="Challenge someone">
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {GAME_LIST.map((game) => (
            <li key={game.id}>
              <button
                onClick={() => setPicked(game)}
                className="surface surface-lift flex h-full w-full flex-col items-start rounded-lg p-4 text-left"
              >
                <span className="font-semibold text-ink-50">{game.name}</span>
                <span className="mt-1 text-xs leading-snug text-ink-400">{game.tagline}</span>
                <span className="mt-3">
                  {game.bountyAllowed ? (
                    <Badge tone="mint">Bounty</Badge>
                  ) : (
                    <Badge>Free play</Badge>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Open bounties">
        {open.isPending ? (
          <Spinner className="size-5 text-ink-400" />
        ) : others.length === 0 ? (
          <EmptyState title="No open bounties right now">
            Post one with “Anyone” and it shows up here.
          </EmptyState>
        ) : (
          <ul className="space-y-2">
            {others.map((b) => (
              <BountyRow key={b.id} bounty={b} meId={meId} />
            ))}
          </ul>
        )}
      </Section>

      {recent.length > 0 && (
        <Section title="Recent">
          <ul className="space-y-2">
            {recent.map((b) => (
              <BountyRow key={b.id} bounty={b} meId={meId} />
            ))}
          </ul>
        </Section>
      )}

      <CreateChallenge game={picked} onClose={() => setPicked(null)} />
    </>
  );
}
