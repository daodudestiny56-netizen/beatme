# BeatMe design system

Dark, premium and local. Three colours only: **white, green and black**. The games and the money are what stand out, and the hero is a chessboard you can actually play. The structure (pill buttons, soft panels, large tight headlines, generous spacing) follows what [tokenaires.cc](https://tokenaires.cc) and [opencircle.cc](https://opencircle.cc) do well; the black canvas and single mint accent come from [nervos.org](https://www.nervos.org).

All tokens live in [`apps/web/src/styles.css`](../apps/web/src/styles.css) (`@theme`). Components use the Tailwind utilities those tokens generate, never raw hex values. The one exception is the game boards, whose square and felt colours are local to [`boards.tsx`](../apps/web/src/app/boards.tsx), and they too are greens, blacks and whites.

## Principles

1. **White, green, black.** No orange, gold, purple or blue anywhere in the interface. Red appears only for errors and a clock about to run out.
2. **One accent.** Mint marks the single thing to do on a screen and the moments that matter (locked, paid, you won). The second player in every game is white.
3. **Local.** Copy talks about the games we grew up playing: Ayo, draughts, Ludo and chess.
4. **Honest.** Testnet, custodial and "coming next" are labelled in plain words, never hidden.
5. **Fast.** Every asset is self-hosted and precached; motion is short and respects reduced-motion settings.

## Colour

| Token                             | Value                             | Use                                                        |
| --------------------------------- | --------------------------------- | ---------------------------------------------------------- |
| `ink-950`                         | `#08080a`                         | Page background                                            |
| `ink-900` / `ink-850` / `ink-800` | `#0b0b0d` / `#111113` / `#18181b` | Bands, cards, hover                                        |
| `ink-700` / `ink-600`             | `#232327` / `#2e2e33`             | Inactive tiles, strong dividers                            |
| `ink-500` … `ink-200`             | `#52525b` … `#d4d4d8`             | Captions, body text, secondary text                        |
| `ink-100` / `ink-50`              | `#ececee` / `#f6f6f3`             | Default text, headings, the second player's pieces         |
| `mint`                            | `#18efb1`                         | The accent: primary buttons, "locked", "paid", focus rings |
| `mint-soft` / `mint-deep`         | `#b2ffe2` / `#0b9e74`             | Hover, pressed, piece rims                                 |
| `danger`                          | `#ff6b6b`                         | Errors, a clock under 20 seconds                           |

Borders are white at low opacity (`border-white/[0.06]` to `/15`) rather than a grey, so they sit naturally on any surface. Body text on black is at least `ink-300` (contrast above 8:1); mint on black is above 13:1.

Badges come in three tones: `mint` (good things: bounty, locked, paid), `white` (waiting, accepted, locking, testnet) and `neutral` (finished, cancelled).

Boards: chess is styled the way players know it from chess.com: cream (`#eeeed2`) and green (`#769656`) squares, coordinates in the square corners, a yellow tint on the selected square and the last move, grey dots for moves and rings for captures, a red glow on a king in check, drag-and-drop or tap-to-move, sliding moves and a promotion picker over the promotion square, with Cburnett's classic Staunton pieces ([`ChessBoard.tsx`](../apps/web/src/app/ChessBoard.tsx)). Draughts uses deep green (`#0f5c44`) and off-white (`#e6efe9`) squares; Ayo and Connect Four sit on dark green felt; Reversi is the classic green; Battleship is black water with white hits and mint for sunk ships; Dots and Boxes and Ludo use mint against white.

## Type

| Role                             | Font                               | Notes                                                           |
| -------------------------------- | ---------------------------------- | --------------------------------------------------------------- |
| Display (headings, numbers)      | **Bricolage Grotesque** (variable) | `font-display`, weight 500, tracking -0.04em, line height 1.04  |
| Text (body, UI)                  | **Aspekta** (variable, 50–1000)    | `font-sans`; self-hosted `AspektaVF.woff2` (30 KB, OFL licence) |
| Data (clocks, amounts in tables) | System monospace                   | `font-mono`                                                     |

Both fonts are self-hosted (no Google Fonts request) and the text font is preloaded. Only Latin subsets are precached.

Scale used on the landing page: hero 46 / 60 / 74 px, section titles 36 / 54 px, card titles 20 to 24 px, body 18 px (lead) and 16 px, labels 11 to 12 px uppercase with wide tracking (`.eyebrow`). Headlines use `.text-fade` (white fading slightly towards the bottom).

## Shape, depth and texture

- **Radius:** `xs` 4px, `sm` 6px, `md` 10px (inputs), `lg` 16px (cards), `xl` 20px, `2xl` 28px (media frames). Buttons and badges are full pills.
- **Surface:** `.surface` is a soft gradient over `ink-850` with a white/7% hairline and `lg` radius.
- **Glows:** large blurred mint ellipses (`.page-glow`) behind heroes and final calls to action, never behind body text.
- **Grid lines:** `.grid-lines` draws a faint board grid that fades out from the centre, echoing the game boards.
- **Grain:** a fractal-noise overlay on the whole page keeps black from looking flat.
- **Glow shadow:** `shadow-glow` on hover of the primary button only.

## Components (apps/web/src/ui)

| Component               | Variants                                                                                                      |
| ----------------------- | ------------------------------------------------------------------------------------------------------------- |
| `Button` / `ButtonLink` | `primary` (mint pill, one per screen), `secondary` (dark pill, hairline), `ghost`; sizes `md` 44px, `lg` 52px |
| `Badge`                 | `mint`, `white`, `neutral`; optional status dot                                                               |
| `StatusPill`, `Amount`  | A bounty's status as a badge; CKB amounts with tabular numbers                                                |
| `Avatar`                | Initials on a mint, mint-soft, mint-deep, white or grey tile picked from the user id                          |
| `Sheet`                 | Bottom sheet on phones, centred dialog on larger screens                                                      |
| `Logo` / `LogoMark`     | The 3x3 board with the mint winning diagonal                                                                  |
| `InstallButton`         | Install prompt, iOS Add to Home Screen steps, or Open app when installed                                      |

## Motion and the hero chessboard

- Entrance: `animate-rise` (rise and fade, expo ease out), staggered by 120ms.
- Interaction: 200ms transitions, buttons press to 98%.
- The hero is a 3D chessboard ([`apps/web/src/pages/hero-chess`](../apps/web/src/pages/hero-chess)), built with three.js and loaded after the page paints (a flat board in perspective shows meanwhile, and wherever WebGL is unavailable).
  - **Pieces:** Staunton-style, turned on a lathe from 2D profiles; knights are an extruded head facing the opponent. Ivory and black lacquer (physical materials with clearcoat), lit by a key light with soft shadows, a studio environment for reflections and a mint rim light.
  - **Board:** wooden squares, maple (`#dcb68b`) and walnut (`#8b5a36`), so both ivory and black pieces read clearly, in a black lacquered frame with a thin mint inlay. The one place brown is used: it is a chessboard.
  - **Self-play:** with nobody touching it, it plays legal chess (chess.js) against itself with a two-ply lookahead, one move every 1.3 seconds; moves arc over the board, captures sink away, the last move glows mint. After mate, a draw or 160 plies the pieces drop back in for a new game.
  - **Interaction:** tap or click a piece of the side to move to take that side: its legal moves show as mint dots (rings for captures), the board answers for the other side, and after 10 seconds untouched it goes back to playing itself. Movable pieces lift under the mouse. Dragging orbits the camera in any direction: sideways all the way round, up and down from nearly overhead to a low side view. After 8 seconds untouched it glides back to the home view.
  - **Cost:** about 170 KB of code (gzipped), loaded on demand; rendering pauses when the board is off-screen or the tab is hidden. With reduced motion the board does not drift and pieces move without animation.

## Mobile and PWA

- Touch targets at least 44px; layouts are mobile first and checked at 390px wide with no horizontal scroll.
- Safe-area insets are respected for notches and the iOS home bar when installed.
- Installable: `manifest.webmanifest` (standalone, black theme, start URL `/app`), maskable and Apple touch icons, and a Workbox service worker that precaches the app shell. The API and the game socket are never cached.
