# DESIGN.md (binding for src/client)
Reference look: Reddit's own palette on a world atlas: orangered for the answer, Reddit blue for actions, light neutral surfaces, and pastel continents on a blue sea (issue #26, ADR 0005). Tokens are in `src/client/tokens.css`; no colour outside them.

| Token | Light | Meaning (one per colour) |
|---|---|---|
| `--primary` / `--on-primary` | #115bca / #fff | interactive only: buttons, your pin, the country you pinned |
| `--accent` / `--accent-wash` | #ff4500 (orangered) / 28% | the signature element only: the true country, its outline and label (and the one pin on the feed splash, #39) |
| `--crowd` | primary at 30% | other players' pins |
| `--ink` / `--muted` / `--border` | #0f1a1c / #576f76 / #dbe4e8 | text / secondary / lines |
| `--canvas` / `--paper` | #f6f8f9 / #fff | page / cards |
| `--sea` / `--coast` / `--shore` / `--land` | #cde4f4 / #b2d3ec / #7d9fb8 / #fff | open water / shallow water / coastline / base of every country shade and country borders |
| `--hue-<region>` | one per continent | a continent's colour family; countries use 6 shades mixed with `--land`, and neighbours never share a shade |
| `--success` / `--danger` | #2e7d32 / #c62828 | states only (errors) |

Map: every sub is a country and every region a continent. Continent names show at the whole-map view and fade out from 1.5x zoom. A country name (r/…) shows once it fits inside the country at 8 px or more. Labels never overlap: continents go first, then countries, biggest first. Marks (pin, truth, crowd) keep a fixed size on screen.

Dark mode: same tokens, redefined under `prefers-color-scheme: dark` and `[data-theme='dark']`.

Type: one family (`--font`, the system sans stack, like Reddit's UI); sizes 12/14/16/20/28 px; weights 400/500/600/700 (700 only for continent names).
Shape: 8 px radius on cards and the map; full radius on buttons and chips. Touch targets at least 44 px.
Never: decorative gradients, glow, glass, emoji in UI chrome, text in capitals, marketing words, motion that only decorates. (Emoji are allowed in the shareable result comment, which is user content.)
Every screen starts with a title or the round HUD and shows data; loading, error and empty (first player) states each have one component.
Mid-round, show only the clue, the map and one action. No option lists, ever (one rule).
Must fit the viewport on a phone without page scroll during a round.
The demo path (splash → 5 rounds → result) looks finished before any other page.
