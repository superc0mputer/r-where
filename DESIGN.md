# DESIGN.md (binding for src/client)
Reference look: the app icon and the Devpost thumbnail, not a generic map app. A glossy sky (the icon's radial blue with soft sunburst rays), white rounded headlines with a navy drop shadow, chunky glossy buttons, white-framed cards and glossy pins, around a world atlas in the icon's hexagon colours (issues #26, #52; ADR 0005; colours taken from `scripts/make-icon.py`). Tokens are in `src/client/tokens.css`; no colour outside them, except white, black and navy alphas for gloss highlights and shadows.

| Token | Light | Meaning (one per colour) |
|---|---|---|
| `--primary` / `--on-primary` | #1360c4 / #fff | yours: the country you pinned, the day's total on the result card |
| `--accent` / `--accent-wash` | #ff5a14 (icon pin orange) / 28% | the signature element only: the true country and its outline (and the one pin on the feed splash, #39) |
| `--accent-text` | #c2410c light, #ff6a2a dark | the true country's name on the map: same orange family, dark enough for 4.5:1 text contrast (#49) |
| `--backdrop` | navy at 55% (dark: near-black at 70%) | behind the rules pop-up |
| `--ink` / `--muted` / `--border` | #0b2545 / #4a6788 / #cfe3f5 | text / secondary / lines |
| `--canvas` / `--paper` | #eef7ff / #fff | page / cards |
| `--sea` / `--sea-light` / `--coast` / `--shore` / `--land` | #bfe6ff / #e2f5ff / #9ed5fb / #4c9fdc / #fff | open water (lighter in the middle, with a faint hexagon grid in `--coast`) / shallow water / coastline / base of every country shade and country borders |
| `--hue-<region>` | one per continent | a continent's colour family; countries use 6 shades mixed with `--land`, and neighbours never share a shade |
| `--success` / `--danger` | #2e7d32 / #c62828 | states only (errors) |
| `--sky-1..3` / `--ray` | #46aef7 → #1f80e0 → #1360c4 / white 8% | the page background; its light centre sits behind the map, never behind text |
| `--sparkle` / `--on-sparkle` | #fff6c2 / #6b4a00 | chips (Sample clue, streak) and their text |
| `--on-sky` / `--navy` / `--pill` | #fff / #0b3d80 / navy 88% | large text straight on the sky, always with a navy drop shadow; small text on the sky sits on a navy pill |
| `--white` | #fff | pin balls and outlines |
| `--frame` / `--lift` | #fff / navy 28% | the white border and soft shadow round cards and the map |
| `--gloss-1..3` | #ff8a4c → #ff4500 → #c83200 | the answer pin and the clue's avatar (the icon's pin) |
| `--button-1..3` / `--gloss-edge` | #f2601f → #d93c00 → #b83000 / #9a2600 | the main button: darker than the pin so white text stays at 3:1 or more |
| `--pin-1..3` | #6cb8ff → #1360c4 → #0b3d80 | your pin |
| `--ghost-1..2` / `--ghost-edge` / `--ghost-text` | white → #e3f2ff / #8fbde8 / #1360c4 | the second button on the result card |
| `--band-high` / `--band-mid` / `--band-low` | #2fb344 / #f5b700 / #f46a61 | a round's score (≥80%, ≥40%, less), same bands as the comment's squares; numbers on them in `--on-band` (#0b2545) |
| `--done` | #1e7f37 | the Posted button |

Map: every sub is a country and every region a continent. On a portrait phone (frame narrower than 0.9:1) the map opens zoomed in (up to 2x) so the land fills the frame's height, centred on the land; swipe sideways to explore, pinch out for the whole map. No wrap-around: scoring measures straight across the map. One level of names at a time: continent names show at the whole-map view and fade out between 1.2x and 1.5x zoom; country names (r/…) appear once they are gone (from 1.5x), each once it reads at 10 px or more; it may run past its country's width (up to 1.6x). Labels never overlap: at the whole map every continent name shows, shrunk as needed but never below 10 px; country names are placed biggest first and skipped where they would overlap. Marks (pin, truth, crowd) keep a fixed size on screen. Dragging the map never selects its names.

Dark mode: same tokens on the icon's deep navy (#0b3d80 sea, a night sky from #2a7fd8 to #071a33), redefined under `prefers-color-scheme: dark` and `[data-theme='dark']`. Buttons and pins keep their light colours.

Type: body text in `--font` (the system sans stack, like Reddit's UI); headlines, the wordmark, buttons, scores and continent names in `--font-display` (the system's rounded face where there is one), weight 800. Sizes 12 to 22 px for text, 30 and 44 px for headlines and the day's score.
Shape: 16 px radius and a 3 px `--frame` border (white, blue-grey in dark mode) on cards and the map; full radius on buttons and chips; hexagons for round pips. Touch targets at least 44 px (buttons are 48).
Gloss: only the sky, the sea, buttons, pins and the clue's avatar carry gradients. Text on the sky is white with a navy shadow (19 px bold or more) or sits on a navy pill; button text is 19 px at weight 800. A disabled button is frosted glass on the sky, never a faded orange.
Motion: feedback only (a pin drops, a score's hexagon pops, the current pip pulses, the loading pin bobs, a pressed button sinks). One exception, the feed splash: a CSS-only attract loop on the game's own map (tiles pop in, the pin tries two spots and lands with a ripple and +5,000, the rays turn, a shine crosses the button), since it is what makes people open the game. All of it stops under `prefers-reduced-motion`, leaving the landed pin as a still picture.
Feed splash: the game's own map (`components/MapArt.tsx`: same outlines, colours and sea) zoomed to fill the frame, with every continent name and no country names: all names show, even one the frame's edge cuts, never some and not others (below 0.36 screen px per map unit, a frame under about 360 x 250 px, the names would wrap and crowd the pin, so none show). The pin lands just above its continent's name with the badge beside its head, so neither covers a name; a test measures that at every feed scale. The pin (44 px) and the +5,000 badge (26 px tall) keep one size on every screen. Under the map, one line of pills makes it read as a daily game: `Daily #N · <date>` (white), players who finished today (or "Be the first today") and the player's streak with a small orange hexagon; pills that don't fit the width drop out, the day pill stays. A player who already finished sees their score and the countdown, and the button reads "See your result".
Never: glow, emoji in UI chrome, text in capitals, marketing words, a hint at the hidden community's name length. (Emoji are allowed in the shareable result comment, which is user content.)
Every screen starts with a title or the round HUD (wordmark and one hexagon per round, coloured by band once played) and shows data; loading and error states each have one component. After a guess, other players' pins show as small blue dots with a white rim, drawn under the names; no dots means nobody else has played that round. The rules live behind a ? in the map's top-right corner; the map itself carries no instructions, only names.
Mid-round, show only the clue, the map and one action. No option lists, ever (one rule).
Must fit the viewport on a phone without page scroll during a round.
The demo path (splash → 5 rounds → result) looks finished before any other page.
