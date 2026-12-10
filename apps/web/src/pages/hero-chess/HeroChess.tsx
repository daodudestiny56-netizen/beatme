import { useEffect, useRef, useState } from "react";

import { useMessages } from "../../i18n/I18n.js";
import type { Messages } from "../../i18n/en/index.js";
import { BoardPlaceholder } from "./BoardPlaceholder.js";
import { ChessScene, type SceneStatus } from "./ChessScene.js";

function describe(m: Messages, status: SceneStatus): { title: string; hint: string } {
  const t = m.landing.board;
  const side = (s: "w" | "b") => (s === "w" ? t.white : t.black);
  if (status.result) {
    // The scene reports the result in English; only its kind is read here. On checkmate the
    // side to move is the side that lost.
    const title = status.result.startsWith("Checkmate")
      ? t.checkmate(side(status.turn === "w" ? "b" : "w"))
      : status.result === "Stalemate"
        ? t.stalemate
        : t.draw;
    return { title, hint: t.newGameSoon };
  }
  if (status.mode === "auto") {
    return {
      title: status.check ? t.check : t.liveGame,
      hint: t.tapToTakeOver,
    };
  }
  const yours = status.turn === status.side;
  return {
    title: t.youArePlaying(side(status.side ?? "w")),
    hint: status.check && yours ? t.youAreInCheck : yours ? t.yourMove : t.thinking,
  };
}

function webglAvailable() {
  try {
    const canvas = document.createElement("canvas");
    return !!canvas.getContext("webgl2");
  } catch {
    return false;
  }
}

/** The hero's interactive 3D chessboard (loaded on demand: three.js is about 170 KB gzipped). */
export default function HeroChess({ reducedMotion }: { reducedMotion: boolean }) {
  const m = useMessages();
  const host = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<SceneStatus | null>(null);
  const [supported] = useState(webglAvailable);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const element = host.current;
    if (!element || !supported || failed) return;
    let scene: ChessScene;
    try {
      scene = new ChessScene(element, setStatus, reducedMotion);
    } catch {
      // Some drivers say WebGL 2 works and then refuse a context: show the 2D board.
      queueMicrotask(() => setFailed(true));
      return;
    }
    // The GPU can drop the context (driver reset, too many tabs): fall back rather than go blank.
    const canvas = element.querySelector("canvas");
    const onLost = () => setFailed(true);
    canvas?.addEventListener("webglcontextlost", onLost);
    let onScreen = true;
    const update = () => scene.setRunning(onScreen && document.visibilityState === "visible");
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry?.isIntersecting ?? true;
      update();
    });
    observer.observe(element);
    document.addEventListener("visibilitychange", update);
    update();
    return () => {
      canvas?.removeEventListener("webglcontextlost", onLost);
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
      scene.dispose();
    };
  }, [supported, failed, reducedMotion]);

  if (!supported || failed) {
    return (
      <div className="relative aspect-square">
        <BoardPlaceholder />
      </div>
    );
  }
  const text = status ? describe(m, status) : null;
  return (
    <div>
      <div className="relative aspect-square">
        {/* The canvas reaches past its box, so a turning, tilting board is never cut off. */}
        <div ref={host} className="absolute -inset-[11%] animate-[fade-in_0.8s_ease-out]" />
      </div>
      {text && (
        <div className="relative mx-auto mt-[13%] flex max-w-sm items-center justify-center gap-3 text-center">
          <span className="flex min-w-0 items-center gap-2.5 text-[13px]">
            <span className="relative flex size-2 shrink-0" aria-hidden>
              <span className="absolute inset-0 animate-ping rounded-full bg-mint/60" />
              <span className="relative size-2 rounded-full bg-mint" />
            </span>
            <span className="truncate font-semibold text-ink-50" aria-live="polite">
              {text.title}
            </span>
          </span>
          <span className="shrink-0 text-[12px] text-ink-400">· {text.hint}</span>
        </div>
      )}
    </div>
  );
}
