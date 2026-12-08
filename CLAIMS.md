# CLAIMS.md   Frozen: 2026-12-08, code freeze at main 18180c0   Owner: Jennifer Wagner (story)
The only source of public numbers (Devpost, README, video, app copy). No number anywhere public without an ID here.

| ID | Claim (as written publicly) | Value | n | How measured (command) | Commit / date | Used in |
|---|---|---|---|---|---|---|
| C-01 | Median seconds to first pin | not measured | | playtest page (local), CSV `msToPin` | | |
| C-02 | Playtest sessions with zero blocking bugs | not measured | | playtest log | | |
| C-03 | Playtesters who commented their result | not measured | | demo post comments / testers | | |
| C-04 | Days generated automatically and live | not measured | | `redis` keys `day:*` in demo sub | | |
| C-05 | Related communities share a border on the map | 111 of 121 hand-picked neighbour pairs (92%) | 121 pairs | `make atlas` (prints the count) | data/28-subscriber-counts / 2026-12-07 (was 116 of 121 before measured sizes) | PR for #26, #28, README, docs/how-it-works.md |
| C-08 | Country area follows measured subscriber counts (area ∝ √members, 6-cell minimum) | 138 of 138 subs measured on 2026-12-07 | 138 subs | mod menu "r/wheredaily: measure atlas" → `devvit logs wheredaily > measure.log` → `./node_modules/.bin/tsx scripts/apply-members.ts measure.log` (prints "updated 138 subs") → `make atlas` | data/28-subscriber-counts / 2026-12-07 | PR for #28, README, docs/how-it-works.md |
| C-09 | Time to build a day from live Reddit posts | 1.1 to 2.0 s (runs: 1.08, 1.11, 1.24, 1.26, 1.36, 1.38, 1.47, 2.00 s) | 8 runs, v0.0.5 to v0.0.7 on r/wheredaily | mod menu "r/wheredaily: test live clues" → `devvit logs wheredaily`, field `ms` of each `LIVE_TEST` line | data/10-live-clues / 2026-12-07 | README, docs/how-it-works.md |
| C-11 | Feed splash download after drawing the game's own map | 82.0 KB gzipped with the daily pills and /api/splash call (81.1 KB with the map change alone; 81.2 KB before both) | splash.html: entry + shared chunk | `make check`, then `for f in dist/client/*.js; do echo $f $(gzip -c $f \| wc -c); done` and add the entry and the chunk `splash.html` links | web/splash-daily / 2026-12-08 | PRs for #54, #58 |
| C-10 | The answer's name on the map passes WCAG AA text contrast in light and dark mode | 5.18:1 light (#c2410c on #ffffff), 5.36:1 dark (#ff6a2a on #0e2546); AA needs 4.5:1 | 2 themes | `node -e "const L=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(x=>x<=0.03928?x/12.92:((x+0.055)/1.055)**2.4);return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2]};const r=(a,b)=>{const[x,y]=[L(a),L(b)].sort((p,q)=>q-p);return((x+0.05)/(y+0.05)).toFixed(2)};console.log(r('#c2410c','#ffffff'),r('#ff6a2a','#0e2546'))"` (tokens from src/client/tokens.css) | web/label-contrast / 2026-12-07 | tokens.css comment, PR #50 |

Quotes (first name, role, permission):

| ID | Quote | Who | When / permission | Used in |
|---|---|---|---|---|

Rules: round honestly; describe what was measured, not what it implies; if a claim breaks, fix or delete it everywhere under "Used in". Sample (fake) clues never produce a claim.
