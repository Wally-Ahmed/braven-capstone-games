# Navy / teal palette (2026-12-01)

The demo uses the same palette as the Capstone deck v1.7 "game look": midnight-navy base, deep navy panels, cyan / teal / mint / sky / soft blue neon accents, white body text. No pink, lime, orange, yellow or purple as decoration.

The palette is defined once, as CSS custom properties in `shared/theme.css` (`:root`). Check the whole repo with `node tools/palette-audit.js`.

## Tokens

| Token | Value | Use |
|---|---|---|
| `--bg` | `#06142b` | page base |
| `--bg-deep` | `#040b1a` | wells, overlays, deepest navy |
| `--panel` | `#0c2647` | panels and cards (opaque) |
| `--card` | `rgba(12, 38, 71, .92)` | panels and cards over the page gradient |
| `--stripe` | `#14365c` | neutral buttons, raised navy |
| `--edge` | `#1e4a78` | stronger navy line, inactive border |
| `--well` | `rgba(4, 11, 26, .55)` | inset wells |
| `--line` / `--line-strong` | `rgba(125, 211, 252, .26)` / `.5` | hairlines and outlines |
| `--ink` | `#061226` | dark text on any light or neon fill |
| `--ink-soft` | `#0b2a4f` | secondary dark text on light paper |
| `--text` | `#ffffff` | body text on navy |
| `--muted` | `#c7e3f5` | secondary text on navy |
| `--dim` | `#8fb4d4` | tertiary text on navy (6.9:1 on `--panel`) |
| `--paper` / `--paper-2` | `#eaf6ff` / `#d7eeff` | light "message" cards and chips on them |
| `--cyan` | `#22e4ff` | neon accent |
| `--teal` | `#1fc7c1` | neon accent |
| `--mint` | `#5eead4` | neon accent (the deck's AQUA) |
| `--sky` | `#38bdf8` | neon accent |
| `--ice` | `#7dd3fc` | neon accent |
| `--soft` / `--accent` | `#9ad7ff` | neon accent, highlight and active states |
| `--blue` / `--blue-deep` | `#5b8cff` / `#2e62d9` | in-family blues for contrast steps |
| `--teal-deep` | `#0e7490` | deep teal fill (white text is AA on it) |
| `--cyan-soft` | `#b8f4ff` | light cyan text (Shield tag) |
| `--glow` | `0 0 18px rgba(34, 228, 255, .35)` | neon glow |
| `--offset` | `5px 5px 0 rgba(31, 199, 193, .55)` | deck-style hard offset shadow |

### Kept on purpose: colours that carry meaning

| Token | Value | Meaning |
|---|---|---|
| `--good` / `--good-deep` / `--good-soft` | `#62e87b` / `#12924a` / `#d8fbe0` | right answer, safe, "green light" |
| `--warn` / `--warn-soft` / `--warn-deep` | `#ffc93c` / `#ffe6a3` / `#3a2a06` | careful, Shield's "hold on" nudge, "yellow light" |
| `--bad` / `--bad-deep` / `--bad-soft` / `--bad-paper` / `--bad-ink` | `#ff5a5f` / `#c92a3c` / `#ffb3b8` / `#ffe3e5` / `#7a0c18` | wrong answer, danger, Report, "red light", errors |

These never stand alone: the icons and words that were there stay.

### Players and teams

`--p1` `#5b8cff` and `--p2` `#5eead4` (the two buzzer zones). `--player-1` to `--player-10`: `#5eead4 #5b8cff #eaf6ff #1290ae #22e4ff #2e62d9 #9ad7ff #38bdf8 #1fc7c1 #7dd3fc`, the six most different first. Emoji and names carry identity as before.

## Old to new

Each old arcade hue has ONE new hue, the same mapping the deck used (`game17.py`), so things that differed before still differ.

| Old (arcade) | New when decorative | New when it carries meaning |
|---|---|---|
| aqua `#22d3ee` | `--cyan` `#22e4ff` | |
| pink `#ff4fa3` | `--teal` `#1fc7c1` | bad / report / danger: `--bad` |
| yellow `#ffd23f` | `--soft` `#9ad7ff` | careful / warning: `--warn` |
| lime `#84f06b` | `--mint` `#5eead4` | right / safe / go: `--good` |
| violet `#a78bfa` | `--ice` `#7dd3fc` | |
| orange `#ff8a3d` | `--sky` `#38bdf8` | |
| lavender text `#d9d0ff #c4b5fd #d6ccff #e9d5ff #e6defc #f1ecff` | `--muted` `#c7e3f5` (`--paper` for the lightest) | |
| purple grounds `#24145e #2b1475 #1e1b4b #2a1b6e #312e81 #2e1065 #1a0d4d #4c1d95 #5b21b6` | navy by lightness: `#040b1a` `#06142b` `#0c2647` `#14365c` `#1e4a78` | |
| purple ink `#1b1446` | `--ink` `#061226` | |
| wine / magenta gradient ends `#9d174d #831843 #b0246f #7c2d92 #4a0d2e` | `#0b2a4f` or `#0e6e86` | |
| slate `#0b1222 / #0f172a / #1e293b / #273449 #334155 / #475569` | `#040b1a / #06142b (ink #061226 as text) / #0c2647 / #14365c / #1e4a78` | |
| slate `#64748b / #94a3b8 / #cbd5e1 / #e2e8f0 #e5e7eb #e0e7ff #ede9fe / #f1f5f9 / #f8fafc` | `#5b84a8 / #8fb4d4 / #c7e3f5 / #d7eeff / #eaf6ff / #f3faff` | |
| teal Shield box `#042f2e / #14b8a6 / #99f6e4 #b6f6ff #a5f3fc / #0f766e #0d9488` | `#072b3a / #1fc7c1 / #b8f4ff / #0e7490` | |
| blues `#3b82f6 / #2563eb #1d4ed8 / #1e3a8a` | `#5b8cff / #2e62d9 / #14365c` (`#38bdf8` stays) | |
| reds `#ef4444 #ff5c7a #ff4f6d #ff2e63 / #b91c1c #e11d48 #be185d / #fca5a5 #ff9db0 #ffd0da #ff8a8a / #ffe1e1 #fee2e2 / #7a0010` | | `#ff5a5f / #c92a3c / #ffb3b8 / #ffe3e5 / #7a0c18` |
| greens `#22c55e #4ade80 / #16a34a #15803d #10b981 #22a06b / #d9ffcf / #0b2a1a #062a12` | | `#62e87b / #12924a / #d8fbe0 / --ink` |
| ambers `#f59e0b #ffb020 #facc15 / #fde68a #ffe9a8 #fff3b0 / #451a03 #1f1300` | | `#ffc93c / #ffe6a3 / #3a2a06` |

`rgba()` follows the same table: `255,79,163` to `31,199,193`; `34,211,238` to `34,228,255`; `255,210,63` to `154,215,255`; `132,240,107` to `94,234,212` (or `98,232,123` when it means "right"); `167,139,250` to `125,211,252`; `255,138,61` to `56,189,248`; `29,16,78` and `30,27,75` to `12,38,71`; `10,4,40` `17,10,48` `10,0,40` `5,0,25` `10,8,30` to `4,11,26`; `27,20,70` to `6,18,38`; `15,23,42` to `6,20,43`; `255,92,122` `239,68,68` `255,79,109` to `255,90,95`; `255,176,32` to `255,201,60`. White and black with alpha stay.

## Rules

1. Decide for every use whether the colour is decoration or meaning. Lime that means "right" becomes `--good`, not mint. Pink or red that means "wrong", "report" or "danger" becomes `--bad`, not teal. Yellow that means "careful" becomes `--warn`, not soft blue.
2. Text colour follows the new background, not the old text colour. Every neon or light fill (`--cyan --teal --mint --sky --ice --soft --blue --paper --good --warn --bad`) takes `--ink` text. White text goes only on navy, `--blue-deep`, `--teal-deep`, `--bad-deep` and `--good-deep`. Body text is at least WCAG AA (4.5:1).
3. Message cards (`.msg`, `.snip`) stay light "paper": `--paper` ground, `--ink` text, `--soft` or `--sky` border, chips on them `--paper-2` with `--ink-soft` text.
4. Action buttons stay tellable apart: primary = soft to sky, Open = sky to ice, Ask Shield / Hint = teal to mint, Report = `--bad-deep` to `--bad` (white text on the deep end only if AA holds, otherwise ink; this is the in-game "Report (scam)" call, while Shield Check's "Report to IT" was that page's primary button before and stays primary), Phish = red, Fine = green.
5. Pages keep working without `shared/theme.css` (a test loads each game with it blocked). A page's own `:root` carries the new values for the tokens it already defined; any other token a page uses is written `var(--token, #hex)` with the palette hex as the fallback. In JS that draws canvas or SVG, use the mapped hex.
6. The QR code stays black on white. Emoji are system glyphs and keep their own colours.
7. Only colour, gradient, border-colour, glow and shadow values change. No text, layout, timing, logic or network change, no new fonts or files loaded.
8. Old token names are gone: `--pink --sun --aqua --lime --violet --orange`. Nothing may reference them.
