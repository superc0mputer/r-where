# 0006. Result comment as the player, join by link, streak flair
Status: accepted (2026-12-07, architect; issue #16). Amended by 0009: the comment now goes under the day's daily post.
## Context
The "Reddit-y" criterion wants players to share and see each other. The result card (#15) needs a "Comment my result" button and a "Join r/<sub>" prompt, and the plan names a streak flair.
## Decision
- New call `POST /api/comment` with `CommentRequest {dayId}` → `CommentResponse {type:'comment', commentId, text}`. The server builds the text itself from the player's finished result (`src/shared/share.ts`), so the client can't post arbitrary text through the app.
- The text is spoiler-free: date, total, one square per round (green ≥ 80% of a round's points, yellow ≥ 40%, else red), streak and rank. Never a sub name or a clue, because it sits under the day's post where others haven't played yet.
- Posted under the post being played (`context.postId`) with `reddit.submitComment({runAs: 'USER'})`, allowed by `permissions.reddit.scope: "user"`.
- One comment per player and day: before posting, the server claims Redis `commented:<day>:<user>` with set-if-absent, so a double tap posts once. A failed post gives the claim back (the player can retry); once posted, the key holds the comment id.
- Errors: 409 `not_finished` before round 5; new code 409 `already_commented` for a second comment on the same day; 404 `not_found` where no poster exists (local preview) or for a logged-out player; 400 for a bad body.
- Join: Devvit can only subscribe a user to the subreddit the app runs in, not to the clue's sub. The client links to `https://www.reddit.com/r/<sub>` with `navigateTo` after the guess (the sub is already known then). No API call.
- Streak flair: after a player's last round the server sets their user flair in the demo sub to `🔥 N-day r/wheredaily streak` (no commas: Reddit flair rejects them). Best effort: a failure is logged, never retried, and never fails the guess. It replaces any flair the player already had in the demo sub.
## Consequences
Contract gains one call, two types and one error code (examples in `src/shared/examples.ts`). The preview prints the comment instead of posting it, so the client button can be built locally. Flair is the first thing to cut if it misbehaves on Reddit.
