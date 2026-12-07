# DESIGN.md (binding for src/client)
Reference look: the app icon's palette on a world atlas: the pin's orange for the answer, the icon's deep blue for actions, sky-blue surfaces and sea, and the icon's hexagon colours for the continents (issue #26, ADR 0005; colours taken from `scripts/make-icon.py`). Tokens are in `src/client/tokens.css`; no colour outside them.

| Token | Light | Meaning (one per colour) |
|---|---|---|
| `--primary` / `--on-primary` | #1360c4 / #fff | interactive only: buttons, your pin, the country you pinned |
| `--accent` / `--accent-wash` | #ff5a14 (icon pin orange) / 28% | the signature element only: the true country and its outline (and the one pin on the feed splash, #39) |
| `--accent-text` | #c2410c light, #ff6a2a dark | the true country's name on the map: same orange family, dark enough for 4.5:1 text contrast (#49) |
| `--crowd` | primary at 30% | other players' pins |
| `--ink` / `--muted` / `--border` | #0b2545 / #4a6788 / #cfe3f5 | text / secondary / lines |
| `--canvas` / `--paper` | #eef7ff / #fff | page / cards |
| `--sea` / `--coast` / `--shore` / `--land` | #bfe6ff / #9ed5fb / #4c9fdc / #fff | open water / shallow water / coastline / base of every country shade and country borders |
| `--hue-<region>` | one per continent | a continent's colour family; countries use 6 shades mixed with `--land`, and neighbours never share a shade |
| `--success` / `--danger` | #2e7d32 / #c62828 | states only (errors) |

Map: every sub is a country and every region a continent. Continent names show at the whole-map view and fade out between 1.2x and 1.8x zoom. A country name (r/…) shows once it reads at 10 px or more; it may run past its country's width (up to 1.6x). Labels never overlap: continents go first, then countries, biggest first. Marks (pin, truth, crowd) keep a fixed size on screen. Dragging the map never selects its names.

Dark mode: same tokens on the icon's deep navy (#0b3d80 sea, #2f9bf0 actions), redefined under `prefers-color-scheme: dark` and `[data-theme='dark']`.

Type: one family (`--font`, the system sans stack, like Reddit's UI); sizes 12/14/16/20/28 px; weights 400/500/600/700 (700 only for continent names).
Shape: 8 px radius on cards and the map; full radius on buttons and chips. Touch targets at least 44 px.
Never: decorative gradients, glow, glass, emoji in UI chrome, text in capitals, marketing words, motion that only decorates. (Emoji are allowed in the shareable result comment, which is user content.)
Every screen starts with a title or the round HUD and shows data; loading, error and empty (first player) states each have one component.
Mid-round, show only the clue, the map and one action. No option lists, ever (one rule).
Must fit the viewport on a phone without page scroll during a round.
The demo path (splash → 5 rounds → result) looks finished before any other page.
