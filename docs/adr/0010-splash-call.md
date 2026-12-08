# 0010. A small read-only call for the feed splash
Status: accepted (2026-12-08, architect; issue #58)
## Context
The feed splash should feel like a daily game: the day's number, how many people played, the player's streak, and their score if they already played. Until now the splash made no API call, and `GET /api/day` builds the day (live Reddit calls on the first open of a day) and sends the day's clues, which is too much for every feed impression.
## Decision
- New call `GET /api/splash` → `SplashResponse {type:'splash', dayId, dayNumber, players, me:{streak, total}}` for today (UTC).
- It only reads Redis: `board:<day>` size (players who finished), `streak:<user>`, `results:<day>:<user>`. It never builds the day and sends no clue data, so ADR 0004 holds trivially.
- `me.streak` counts only while the last finished day is today or yesterday; a broken streak reads 0 (the stored count is kept until the next finish resets it, as before).
- `me.total` is the player's total once all rounds are played, else null.
- Logged-out viewers share one name (`anonymous`), so for them `me` is always `{streak: 0, total: null}`: the feed never shows one stranger's score to everyone.
- `dayNumber` uses `dayNumber()` from `src/shared/post-title.ts`, the same number as the post title (ADR 0009).
- The splash shows nothing extra until the call answers and nothing at all if it fails: it never blocks the Play button.
## Consequences
One extra request per feed impression, three Redis reads, no Reddit calls. Contract: one type and example (`exampleSplash`).
