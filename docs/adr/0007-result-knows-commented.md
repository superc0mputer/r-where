# 0007. The result says whether the player already commented
Status: proposed (2026-12-07, issue #42; needs the architect's approval)
## Context
After a reload the result card showed "Comment my result" again, even when the player had already posted. It only switched to "You already posted today's result." after a tap and a 409 `already_commented` (ADR 0006).
## Decision
- `ResultResponse` gains `commented: boolean`.
- `/api/result` fills it from the Redis key `commented:<day>:<user>` that ADR 0006 already keeps: true when it holds a comment id. A claim in flight (`pending:…`) or a released claim after a failed post counts as false.
- The result card starts in the posted state when `commented` is true.
## Consequences
One field more in the contract, example in `src/shared/examples.ts`. No new Redis keys or calls. A claim left pending by a crash shows the button; a tap then gets 409 `already_commented` and the card switches to posted, as before.
