import { connectFour, type ConnectFourState } from "@beatme/games";
import type { RulesResult } from "@beatme/engine";
import type { Seat } from "@beatme/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "wouter";

import { ConnectFourBoard } from "../app/boards.js";
import { useMessages } from "../i18n/I18n.js";
import { Button } from "../ui/Button.js";
import { Avatar } from "../ui/kit.js";
import { useCosmetics } from "./cosmetics.js";
import {
  chooseConnectFourMove,
  readPracticeProgress,
  recordPracticeResult,
  savePracticeProgress,
  utcDay,
  type BotDifficulty,
  type PracticeOutcome,
  type PracticeProgress,
} from "./offline-practice.js";

interface Match {
  mode: "daily" | "practice";
  day: string | null;
  seed: string;
  difficulty: BotDifficulty;
  state: ConnectFourState;
}

function isDay(value: string): boolean {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function localSeed(): string {
  return (
    globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
}

function newMatch(
  mode: Match["mode"],
  seed: string,
  difficulty: BotDifficulty = "standard",
  day: string | null = null,
): Match {
  return {
    mode,
    day,
    seed,
    difficulty,
    state: connectFour.init(seed),
  };
}

function initialMatch(): { match: Match; warning: string | null } {
  const today = utcDay();
  const params = new URLSearchParams(window.location.search);
  const requestedDay = params.get("day");
  if (requestedDay !== null) {
    if (!isDay(requestedDay)) {
      return {
        match: newMatch("daily", `connect-four:${today}`, "standard", today),
        warning: "invalid",
      };
    }
    if (requestedDay > today) {
      return {
        match: newMatch("daily", `connect-four:${today}`, "standard", today),
        warning: "future",
      };
    }
    return {
      match: newMatch("daily", `connect-four:${requestedDay}`, "standard", requestedDay),
      warning: null,
    };
  }

  if (params.get("mode") === "practice") {
    const seed = params.get("seed");
    const difficulty = params.get("difficulty");
    if (
      seed &&
      /^[a-zA-Z0-9_-]{1,100}$/.test(seed) &&
      (difficulty === "easy" || difficulty === "standard")
    ) {
      return { match: newMatch("practice", seed, difficulty), warning: null };
    }
    return {
      match: newMatch("daily", `connect-four:${today}`, "standard", today),
      warning: "invalid-practice",
    };
  }
  return {
    match: newMatch("daily", `connect-four:${today}`, "standard", today),
    warning: null,
  };
}

function outcomeOf(result: RulesResult): PracticeOutcome | null {
  if (result.status === "draw") return "draw";
  if (result.status !== "win") return null;
  return result.winner === 0 ? "win" : "loss";
}

function botMoveCount(state: ConnectFourState): number {
  return state.board.filter((seat) => seat !== null).length;
}

function challengeUrl(match: Match): string {
  const params = new URLSearchParams();
  if (match.mode === "daily" && match.day) {
    params.set("day", match.day);
  } else {
    params.set("mode", "practice");
    params.set("seed", match.seed);
    params.set("difficulty", match.difficulty);
  }
  return `${window.location.origin}/play/practice?${params}`;
}

export function OfflinePracticePage() {
  const cosmetics = useCosmetics();
  const t = useMessages().phone.practice;
  const [initial] = useState(initialMatch);
  const [match, setMatch] = useState(initial.match);
  const [savedProgress] = useState(readPracticeProgress);
  const [progress, setProgress] = useState<PracticeProgress>(savedProgress.progress);
  const progressRef = useRef(progress);
  const [storageWarning, setStorageWarning] = useState<string | null>(savedProgress.warning);
  const [message, setMessage] = useState<string | null>(
    initial.warning === "invalid"
      ? t.invalidSharedDate
      : initial.warning === "future"
        ? t.futureSharedDate
        : initial.warning === "invalid-practice"
          ? t.invalidSharedPractice
          : null,
  );
  const [difficulty, setDifficulty] = useState<BotDifficulty>("standard");
  const completedSeed = useRef<string | null>(null);
  const rulesResult = connectFour.result(match.state);
  const outcome = outcomeOf(rulesResult);

  const recordFinishedGame = useCallback(
    (finishedMatch: Match, result: PracticeOutcome) => {
      if (completedSeed.current === finishedMatch.seed) return;
      completedSeed.current = finishedMatch.seed;
      const day =
        finishedMatch.mode === "daily" && finishedMatch.day === utcDay()
          ? finishedMatch.day
          : undefined;
      const updated = recordPracticeResult(progressRef.current, result, day);
      progressRef.current = updated;
      setProgress(updated);
      if (!savePracticeProgress(updated)) {
        setStorageWarning(t.storageWarning);
      } else {
        setStorageWarning(null);
      }
    },
    [t.storageWarning],
  );

  const start = (mode: Match["mode"], seed: string, level: BotDifficulty, day: string | null) => {
    completedSeed.current = null;
    setMessage(null);
    setMatch(newMatch(mode, seed, level, day));
  };

  useEffect(() => {
    if (match.state.next !== 1 || connectFour.result(match.state).status !== "ongoing") return;
    const timer = window.setTimeout(() => {
      const move = chooseConnectFourMove(match.state, 1, match.difficulty, match.seed);
      const state = connectFour.apply(match.state, move, 1);
      const next = { ...match, state };
      setMatch(next);
      const result = outcomeOf(connectFour.result(state));
      if (result) recordFinishedGame(next, result);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [match, recordFinishedGame]);

  const playMove = (move: unknown) => {
    const parsed = connectFour.moveSchema.safeParse(move);
    if (!parsed.success || match.state.next !== 0 || outcome) return;
    const invalid = connectFour.validate(match.state, parsed.data, 0);
    if (invalid) {
      setMessage(invalid);
      return;
    }
    const state = connectFour.apply(match.state, parsed.data, 0);
    const next = { ...match, state };
    setMatch(next);
    const result = outcomeOf(connectFour.result(state));
    if (result) recordFinishedGame(next, result);
  };

  const shareResult = async () => {
    if (!outcome) return;
    const resultText = outcome === "win" ? t.win : outcome === "loss" ? t.loss : t.draw;
    const text = `${resultText} ${t.moves(botMoveCount(match.state))} · BeatMe Connect Four`;
    const url = challengeUrl(match);
    try {
      if (navigator.share) {
        await navigator.share({ title: "BeatMe Connect Four", text, url });
        return;
      }
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(`${text}\n${url}`);
        setMessage(t.shareCopied);
        return;
      }
      setMessage(t.shareUnavailable);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setMessage(t.shareUnavailable);
    }
  };

  const dailyDay = match.day ?? utcDay();
  const dailyMatch = match.mode === "daily" && dailyDay === utcDay();
  const playerName = t.you;
  const botName = `${t.bot} · ${match.difficulty === "easy" ? t.easy : t.standard}`;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-sm">
        <Link href="/games" className="text-ink-400 hover:text-ink-50">
          ← {t.back}
        </Link>
        <span className="text-ink-300">
          {match.mode === "daily" ? t.dailyFor(dailyDay) : t.practice}
        </span>
      </div>

      <section className="surface rounded-xl p-4">
        <h1 className="font-display text-2xl font-semibold text-ink-50">{t.title}</h1>
        <p className="mt-1 text-sm text-ink-300">{t.intro}</p>
        <p className="mt-3 text-xs font-semibold text-mint">{t.noBet}</p>
        <p className="mt-2 text-xs text-ink-500">{t.localOnly}</p>
      </section>

      {storageWarning && (
        <p
          role="status"
          className="rounded-lg border border-amber-300/20 p-3 text-sm text-amber-100"
        >
          {storageWarning}
        </p>
      )}

      <section className="surface rounded-xl p-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-ink-50">{t.gamesPlayed(progress.gamesPlayed)}</h2>
            <p className="mt-1 text-sm text-ink-300">
              {t.record(progress.wins, progress.losses, progress.draws)}
            </p>
          </div>
          <span className="rounded-full bg-mint/10 px-3 py-1 text-sm font-semibold text-mint">
            {progress.dailyStreak > 0 ? t.dailyStreak(progress.dailyStreak) : t.noStreak}
          </span>
        </div>
        {progress.bestDailyStreak > progress.dailyStreak && (
          <p className="text-xs text-ink-500">{t.streakNote}</p>
        )}
      </section>

      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-ink-200">
          {match.mode === "daily" ? t.dailyFor(dailyDay) : t.practice}
        </p>
        {match.mode === "practice" && (
          <div className="flex gap-2" aria-label="Bot difficulty">
            <button
              type="button"
              onClick={() => {
                setDifficulty("easy");
                setMatch((current) =>
                  current.mode === "practice" ? { ...current, difficulty: "easy" } : current,
                );
              }}
              aria-pressed={difficulty === "easy"}
              className={`rounded-md px-3 py-1.5 text-xs ${difficulty === "easy" ? "bg-mint text-ink-950" : "bg-ink-800 text-ink-300"}`}
            >
              {t.easy}
            </button>
            <button
              type="button"
              onClick={() => {
                setDifficulty("standard");
                setMatch((current) =>
                  current.mode === "practice" ? { ...current, difficulty: "standard" } : current,
                );
              }}
              aria-pressed={difficulty === "standard"}
              className={`rounded-md px-3 py-1.5 text-xs ${difficulty === "standard" ? "bg-mint text-ink-950" : "bg-ink-800 text-ink-300"}`}
            >
              {t.standard}
            </button>
          </div>
        )}
      </div>

      <div className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-ink-850 px-3 py-2.5">
        <Avatar name={playerName} id="practice-player" size={32} frame={cosmetics.avatarFrame} />
        <p className="flex-1 text-sm font-semibold text-ink-50">{playerName}</p>
        {match.state.next === 0 && !outcome && (
          <span className="text-xs text-mint">{t.yourTurn}</span>
        )}
      </div>

      <ConnectFourBoard
        view={match.state}
        seat={0 satisfies Seat}
        myTurn={match.state.next === 0 && !outcome}
        active={!outcome}
        onMove={playMove}
        connectFourTheme={cosmetics.connectFourTheme}
      />

      <div className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-ink-850 px-3 py-2.5">
        <Avatar name={botName} id="beatme-connect-four-bot" size={32} />
        <p className="flex-1 truncate text-sm font-semibold text-ink-50">{botName}</p>
        {match.state.next === 1 && !outcome && (
          <span className="text-xs text-ink-300">{t.botThinking}</span>
        )}
      </div>

      {outcome && (
        <section className="surface rounded-xl p-5 text-center">
          <h2
            className={`font-display text-3xl font-semibold ${outcome === "win" ? "text-mint" : "text-ink-50"}`}
          >
            {outcome === "win" ? t.win : outcome === "loss" ? t.loss : t.draw}
          </h2>
          <p className="mt-2 text-sm text-ink-300">{t.moves(botMoveCount(match.state))}</p>
          <div className="mt-5 grid gap-2">
            <Button onClick={() => void shareResult()}>{t.share}</Button>
            <Button
              variant="secondary"
              onClick={() => start("daily", `connect-four:${utcDay()}`, "standard", utcDay())}
            >
              {t.startDaily}
            </Button>
            <Button
              variant="ghost"
              onClick={() => start("practice", localSeed(), difficulty, null)}
            >
              {t.startPractice}
            </Button>
          </div>
        </section>
      )}

      {message && (
        <p role="status" className="rounded-lg bg-ink-800 p-3 text-sm text-ink-200">
          {message}
        </p>
      )}
      {!dailyMatch && match.mode === "daily" && (
        <p className="text-center text-xs text-ink-500">{t.streakNote}</p>
      )}
    </div>
  );
}
