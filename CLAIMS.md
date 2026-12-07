# CLAIMS.md   Frozen: <at code freeze, phase 6>   Owner: <story owner>
The only source of public numbers (Devpost, README, video, app copy). No number anywhere public without an ID here.

| ID | Claim (as written publicly) | Value | n | How measured (command) | Commit / date | Used in |
|---|---|---|---|---|---|---|
| C-01 | Median seconds to first pin | not measured | | playtest page (local), CSV `msToPin` | | |
| C-02 | Playtest sessions with zero blocking bugs | not measured | | playtest log | | |
| C-03 | Playtesters who commented their result | not measured | | demo post comments / testers | | |
| C-04 | Days generated automatically and live | not measured | | `redis` keys `day:*` in demo sub | | |
| C-05 | Related communities share a border on the map | 111 of 121 hand-picked neighbour pairs (92%) | 121 pairs | `make atlas` (prints the count) | data/28-subscriber-counts / 2026-12-07 (was 116 of 121 before measured sizes) | PR for #26, #28 |
| C-08 | Country area follows measured subscriber counts (area ∝ √members, 6-cell minimum) | 138 of 138 subs measured on 2026-12-07 | 138 subs | mod menu "r/wheredaily: measure atlas" → `devvit logs wheredaily > measure.log` → `./node_modules/.bin/tsx scripts/apply-members.ts measure.log` (prints "updated 138 subs") → `make atlas` | data/28-subscriber-counts / 2026-12-07 | PR for #28 |

Quotes (first name, role, permission):

| ID | Quote | Who | When / permission | Used in |
|---|---|---|---|---|

Rules: round honestly; describe what was measured, not what it implies; if a claim breaks, fix or delete it everywhere under "Used in". Sample (fake) clues never produce a claim.
