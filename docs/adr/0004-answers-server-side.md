# 0004. Answers stay on the server; one pin per round, in order
Status: accepted (2026-12-01, architect)
## Context
The webview is inspectable. A leaderboard is only fair if the answer is unknown before guessing.
## Decision
- `/api/day` returns clues without `sub`; `/api/guess` returns the truth after storing the pin.
- One guess per round per user, rounds in order (409 `already_guessed` / `out_of_order`).
- Crowd pins are stored per round as `user → "x,y"`; the client gets at most 200 pins and never usernames.
- Leaderboard: Redis sorted set `board:<dayId>`, written when round 5 is done. Streak: hash `streak:<user>` {last, count}.
## Consequences
Cheating needs a second account, which is fine for a daily game. The client cannot show the answer offline.
