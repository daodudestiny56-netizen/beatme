import { Component, type ReactNode } from "react";

import { useMessages } from "../../i18n/I18n.js";

const BACK_RANK = ["R", "N", "B", "Q", "K", "B", "N", "R"];

/** The starting position, a8..h1, as piece image names ("bR", "wP") or null. */
const START: (string | null)[] = [
  ...BACK_RANK.map((p) => `b${p}`),
  ...Array<string>(8).fill("bP"),
  ...Array<null>(32).fill(null),
  ...Array<string>(8).fill("wP"),
  ...BACK_RANK.map((p) => `w${p}`),
];

/**
 * A wooden board in perspective with the pieces set up. Shown while the 3D board loads, and
 * instead of it wherever it cannot run: no WebGL, the 3D code failed to load, or the graphics
 * context was lost.
 */
export function BoardPlaceholder({ pieces = true }: { pieces?: boolean }) {
  const m = useMessages();
  return (
    <div
      className="absolute inset-0 flex items-center justify-center [perspective:1100px]"
      aria-label={m.landing.board.placeholder}
      role="img"
    >
      <div className="grid aspect-square w-[78%] grid-cols-8 overflow-hidden rounded-[4px] shadow-[0_40px_60px_-20px_rgb(0_0_0/0.85),0_0_0_6px_#5c3a22] [transform:rotateX(38deg)]">
        {START.map((piece, i) => (
          <span
            key={i}
            className={`relative ${(Math.floor(i / 8) + i) % 2 === 0 ? "bg-[#dcb68b]" : "bg-[#8b5a36]"}`}
          >
            {pieces && piece && (
              <img
                src={`/pieces/${piece}.svg`}
                alt=""
                className="absolute inset-0 size-full [transform:rotateX(-38deg)_translateY(-18%)] [transform-origin:bottom]"
              />
            )}
          </span>
        ))}
      </div>
    </div>
  );
}

/** If the 3D board fails in any way, show the 2D board instead of a broken hero. */
export class BoardBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    return this.state.failed ? (
      <div className="relative aspect-square">
        <BoardPlaceholder />
      </div>
    ) : (
      this.props.children
    );
  }
}
