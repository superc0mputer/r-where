# DESIGN.md (binding for src/client)
Reference look: an old paper atlas (our own identity, not Snoo or Reddit chrome; the brief warns against on-the-nose Reddit theming). Tokens in `src/client/tokens.css`; no colour outside them.

| Token | Light | Meaning (one per colour) |
|---|---|---|
| `--primary` | #1f5fa8 | interactive only: buttons, your pin |
| `--accent` | #d93900 | the signature element only: the true location and its label |
| `--crowd` | primary at 28% | other players' pins |
| `--ink` / `--muted` / `--border` / `--paper` | #2b2418 / #7a6a52 / #cdbb98 / #fbf6ea | text / secondary / lines / cards |
| `--sea` / `--land` | #ece2cb / #e2d3b0 | map background / regions |
| `--success` / `--danger` | #2f7d32 / #b3261e | states only (errors) |

Dark mode: same tokens, redefined under `prefers-color-scheme: dark` and `[data-theme='dark']`.

Type: one family (`--font`, Iowan Old Style → Palatino → Georgia); sizes 12/14/16/20/28 px; weights 400/500/600.
Shape: 8 px radius on cards and the map; full radius on buttons and chips. Touch targets at least 44 px.
Never: decorative gradients, glow, glass, emoji in UI chrome, text in capitals, marketing words, motion that only decorates. (Emoji are allowed in the shareable result comment, which is user content.)
Every screen starts with a title or the round HUD and shows data; loading, error and empty (first player) states each have one component.
Mid-round, show only the clue, the map and one action. No option lists, ever (one rule).
Must fit the viewport on a phone without page scroll during a round.
The demo path (splash → 5 rounds → result) looks finished before any other page.
