# 0002. Our own hand-made atlas; anvaka's coordinates only with written permission
Status: accepted (2026-12-01, team)
## Context
anvaka's map-of-reddit code is MIT, but map-of-reddit-data has no licence. The rules require authorization for third-party data.
## Decision
- The game reads one file: `src/shared/atlas.json` `{version, regions[], subs[{sub, region, x, y}]}` on a 1000 × 700 map.
- v0 is the 62-sub playtest atlas. Grow to ~300–400 subs (phase 3).
- Swap in anvaka's coordinates only with his written permission. No reply by phase 4 means we keep our own atlas.
## Consequences
Licence-clean and our own look. Distances are our judgment, so fairness must be tested with playtests and evals.
