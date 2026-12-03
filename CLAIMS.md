# CLAIMS.md   Frozen: <at code freeze, phase 6>   Owner: <story owner>
The only source of public numbers (Devpost, README, video, app copy). No number anywhere public without an ID here.

| ID | Claim (as written publicly) | Value | n | How measured (command) | Commit / date | Used in |
|---|---|---|---|---|---|---|
| C-01 | Median seconds to first pin | not measured | | playtest page (local), CSV `msToPin` | | |
| C-02 | Playtest sessions with zero blocking bugs | not measured | | playtest log | | |
| C-03 | Playtesters who commented their result | not measured | | demo post comments / testers | | |
| C-04 | Days generated automatically and live | not measured | | `redis` keys `day:*` in demo sub | | |
| C-05 | Related communities share a border on the map | 115 of 121 hand-picked neighbour pairs (95%) | 121 pairs | `make atlas` (prints the count) | web/country-map / 2026-12-03 | PR for #26 |

Quotes (first name, role, permission):

| ID | Quote | Who | When / permission | Used in |
|---|---|---|---|---|

Rules: round honestly; describe what was measured, not what it implies; if a claim breaks, fix or delete it everywhere under "Used in". Sample (fake) clues never produce a claim.
