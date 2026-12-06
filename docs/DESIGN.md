# BeatMe design system

Dark, premium and quiet, so the games and the money are what stand out. Inspired by the dark mode of [nervos.org](https://www.nervos.org) (true black, white type, one mint accent, sharp corners, frosted navigation), adapted for a game product.

All tokens live in [`apps/web/src/styles.css`](../apps/web/src/styles.css) (`@theme`). Components use the Tailwind utilities those tokens generate, never raw hex values.

## Principles

1. **Black is the canvas.** True black backgrounds, near-black surfaces, hairline borders. No grey "card soup".
2. **One accent.** CKB mint marks the single thing to do on a screen and the moments that matter (locked, paid). Iris and lilac are the second voice, used sparingly.
3. **Sharp and editorial.** Small radii, big confident headlines, generous space.
4. **Honest.** Testnet, custodial and "coming next" are labelled in plain words, never hidden.
5. **Fast.** Every asset is self-hosted and precached; motion is short and respects reduced-motion settings.

## Colour

| Token                             | Value                             | Use                                                        |
| --------------------------------- | --------------------------------- | ---------------------------------------------------------- |
| `ink-950`                         | `#000000`                         | Page background                                            |
| `ink-900` / `ink-850` / `ink-800` | `#070808` / `#0c0d0d` / `#111313` | Bands, cards, hover                                        |
| `ink-700` / `ink-600`             | `#1c1f1f` / `#2a2e2e`             | Inactive tiles, strong dividers                            |
| `ink-400` / `ink-300` / `ink-200` | `#6a7171` / `#9ea4a4` / `#c9cdcd` | Captions, body text, secondary text                        |
| `ink-100` / `ink-50`              | `#e7eaeb` / `#f4f6f6`             | Default text, headings                                     |
| `mint`                            | `#18efb1`                         | The accent: primary buttons, "locked", "paid", focus rings |
| `mint-soft` / `mint-deep`         | `#b2ffe2` / `#0b9e74`             | Hover, pressed                                             |
| `iris`                            | `#5700ff`                         | Background glows only                                      |
| `lilac`                           | `#bb9bff`                         | Secondary highlights                                       |
| `cream` / `rose` / `sky`          | `#ffe99b` / `#ff90d9` / `#98ffff` | Status: pending, attention, info                           |
| `danger`                          | `#ff6b6b`                         | Errors, lost                                               |

Borders are white at low opacity (`border-white/[0.06]` to `/15`) rather than a grey, so they sit naturally on any surface. Body text on black is at least `ink-300` (contrast above 8:1); mint on black is above 13:1.

## Type

| Role                             | Font                               | Notes                                                        |
| -------------------------------- | ---------------------------------- | ------------------------------------------------------------ |
| Display (headings, numbers)      | **Bricolage Grotesque** (variable) | `font-display`, tight tracking (-0.025em), balanced wrapping |
| Text (body, UI)                  | **Inter** (variable)               | `font-sans`, character variants `cv11`, `ss01`               |
| Data (clocks, amounts in tables) | System monospace                   | `font-mono`                                                  |

Both fonts are self-hosted from `@fontsource-variable` (no Google Fonts request). Only the Latin subsets are precached; other scripts load the first time a page needs them.

Scale used on the landing page: hero 44 / 60 / 68 px, section titles 36 / 48 px, card titles 20 to 24 px, body 18 px (lead) and 16 px, labels 11 to 12 px uppercase with wide tracking (`.eyebrow`).

## Shape, depth and texture

- **Radius:** `xs` 3px (badges), `sm` 4px, `md` 6px (buttons), `lg` 10px (cards), `xl` 16px (media frames).
- **Surface:** `.surface` is `ink-850` with a white/7% hairline and `lg` radius.
- **Glows:** large blurred `iris` and `mint` ellipses behind heroes and final calls to action, never behind body text.
- **Grid lines:** `.grid-lines` draws a faint 56px board grid that fades out from the centre, echoing the game boards.
- **Grain:** a 4.5% fractal-noise overlay on the whole page keeps true black from looking flat.
- **Glow shadow:** `shadow-glow` on hover of the primary button only.

## Components (apps/web/src/ui)

| Component               | Variants                                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------------------ |
| `Button` / `ButtonLink` | `primary` (mint, one per screen), `secondary` (hairline outline), `ghost`; sizes `md` (44px) and `lg` (52px) |
| `Badge`                 | `mint`, `lilac`, `cream`, `neutral`; optional status dot                                                     |
| `Logo` / `LogoMark`     | The 3x3 board with the mint winning diagonal                                                                 |
| `InstallButton`         | Install prompt, iOS Add to Home Screen steps, or Open app when installed                                     |

## Motion

- Entrance: `animate-rise` (14px rise and fade, 0.9s, expo ease out), staggered by 120ms.
- Interaction: 200ms transitions, buttons press to 98%.
- The hero loop is 4 seconds, about 40 KB (`hero.webm` VP9, `hero.mp4` H.264 for Safari), with a 6 KB poster. Anyone with reduced motion turned on sees the poster only. The video is generated by `apps/web/scripts/make_hero.py`.

## Mobile and PWA

- Touch targets at least 44px; layouts are mobile first and checked at 390px wide with no horizontal scroll.
- Safe-area insets are respected for notches and the iOS home bar when installed.
- Installable: `manifest.webmanifest` (standalone, portrait, black theme), maskable and Apple touch icons, and a Workbox service worker that precaches the app shell. The API and the game socket are never cached.
