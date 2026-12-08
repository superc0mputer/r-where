# 0009. Result comments go under the day's daily post
Status: accepted (2026-12-08, architect; issue #55). Amends ADR 0006.
## Context
ADR 0006 posts "Comment my result" under the post being played. Every post opens today's map, so a player who opens an older post comments under it, and the day's results end up scattered. Players expect them together under that day's post, like other daily games.
## Decision
- When the app creates a daily post (the 00:00 UTC scheduler or the moderator menu), it stores the post id in Redis under `dailyPost:<dayId>`. A second post for the same day replaces it, so the newest one wins.
- `POST /api/comment` posts under `dailyPost:<dayId>` for the result's day. If none is recorded (days before this change), it falls back to the post being played, as before.
- The daily post is titled `Where Daily #N - <Weekday, Month D, YYYY>` (UTC), counting 8 December 2026 as #1 (`src/shared/post-title.ts`).
## Consequences
One new Redis key per day, written once. No contract change: the comment request and response are unchanged. If the recorded post is deleted, the comment fails and the player sees the existing error; a moderator re-posts today's map, which records the new post.
