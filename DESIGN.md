# DESIGN.md (binding for src/client)
Reference look: the app icon and the Devpost thumbnail, not a generic map app. A glossy sky (the icon's radial blue with soft sunburst rays and a few sparkles), white rounded headlines with a navy drop shadow, chunky glossy buttons, white-framed cards and glossy pins, around a world atlas in the icon's hexagon colours (issues #26, #52; ADR 0005; colours taken from `scripts/make-icon.py`). Tokens are in `src/client/tokens.css`; no colour outside them, except white and navy alphas for shadows and the hint pill.

| Token | Light | Meaning (one per colour) |
|---|---|---|
| `--primary` / `--on-primary` | #1360c4 / #fff | yours: the country you pinned, the day's total on the result card |
| `--accent` / `--accent-wash` | #ff5a14 (icon pin orange) / 28% | the signature element only: the true country and its outline (and the one pin on the feed splash, #39) |
| `--accent-text` | #c2410c light, #ff6a2a dark | the true country's name on the map: same orange family, dark enough for 4.5:1 text contrast (#49) |
| `--crowd` | primary at 30% | other players' pins |
| `--ink` / `--muted` / `--border` | #0b2545 / #4a6788 / #cfe3f5 | text / secondary / lines |
| `--canvas` / `--paper` | #eef7ff / #fff | page / cards |
| `--sea` / `--coast` / `--shore` / `--land` | #bfe6ff / #9ed5fb / #4c9fdc / #fff | open water / shallow water / coastline / base of every country shade and country borders |
| `--hue-<region>` | one per continent | a continent's colour family; countries use 6 shades mixed with `--land`, and neighbours never share a shade |
| `--success` / `--danger` | #2e7d32 / #c62828 | states only (errors) |
| `--sky-1..3` / `--ray` / `--sparkle` | #8fdbff → #2f9bf0 → #1360c4 / white 8% / #fff6c2 | the page background behind everything |
| `--on-sky` / `--navy` | #fff / #0b3d80 | text straight on the sky, always with a navy drop shadow |
| `--frame` / `--lift` | #fff / navy 28% | the white border and soft shadow round cards and the map |
| `--gloss-1..3` / `--gloss-edge` | #ff8a4c → #ff4500 → #c83200 / #9a2600 | the main button and the answer pin (the icon's pin) |
| `--pin-1..3` | #6cb8ff → #1360c4 → #0b3d80 | your pin |
| `--ghost-*` | white → #e3f2ff, text #1360c4 | the second button on the result card |
| `--band-high` / `--band-mid` / `--band-low` | #2fb344 / #f5b700 / #f0483e | a round's score (≥80%, ≥40%, less), same bands as the comment's squares |
| `--done` | #1e7f37 | the Posted button |

Map: every sub is a country and every region a continent. Continent names show at the whole-map view and fade out between 1.2x and 1.8x zoom. A country name (r/…) shows once it reads at 10 px or more; it may run past its country's width (up to 1.6x). Labels never overlap: continents go first, then countries, biggest first. Marks (pin, truth, crowd) keep a fixed size on screen. Dragging the map never selects its names.

Dark mode: same tokens on the icon's deep navy (#0b3d80 sea, a night sky from #2a7fd8 to #071a33), redefined under `prefers-color-scheme: dark` and `[data-theme='dark']`. Buttons and pins keep their light colours.

Type: body text in `--font` (the system sans stack, like Reddit's UI); headlines, the wordmark, buttons, scores and continent names in `--font-display` (the system's rounded face where there is one), weight 800. Sizes 12/14/16/19/20/22/30/44 px.
Shape: 16 px radius and a 3 px white frame on cards and the map; full radius on buttons and chips; hexagons for round pips. Touch targets at least 44 px (buttons are 48).
Gloss: only the sky, buttons, pins and the clue's avatar carry gradients. Text on the sky is white with a navy shadow; text on orange is 18 px or more at weight 800. A disabled button is frosted glass on the sky, never a faded orange.
Motion: feedback only (a pin drops, a score's hexagon pops, the current pip pulses, the loading pin bobs, a pressed button sinks). All of it stops under `prefers-reduced-motion`.
Never: glow, emoji in UI chrome, text in capitals, marketing words, a hint at the hidden community's name length. (Emoji are allowed in the shareable result comment, which is user content.)
Every screen starts with a title or the round HUD (wordmark and one hexagon per round, coloured by band once played) and shows data; loading, error and empty (first player) states each have one component.
Mid-round, show only the clue, the map and one action. No option lists, ever (one rule).
Must fit the viewport on a phone without page scroll during a round.
The demo path (splash → 5 rounds → result) looks finished before any other page.
