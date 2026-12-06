import { useEffect, useRef, useState } from "react";

import { BoardPlaceholder } from "./BoardPlaceholder.js";
import { ChessScene, type SceneStatus } from "./ChessScene.js";

const SIDE = { w: "White", b: "Black" } as const;

function describe(status: SceneStatus): { title: string; hint: string } {
  if (status.result) return { title: status.result, hint: "A new game starts in a moment" };
  if (status.mode === "auto") {
    return {
      title: status.check ? "Check!" : "A live game",
      hint: "Tap a piece to take over",
    };
  }
  const yours = status.turn === status.side;
  return {
    title: `You're playing ${SIDE[status.side ?? "w"]}`,
    hint: status.check && yours ? "You're in check" : yours ? "Your move" : "Thinking…",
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
  const text = status ? describe(status) : null;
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
