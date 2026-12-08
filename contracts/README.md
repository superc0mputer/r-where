# Contracts

The only interface between the client lane and the server lane.

| What | Where |
|---|---|
| Types for every call | [`src/shared/api.ts`](../src/shared/api.ts) |
| One example per call (type-checked in CI) | [`src/shared/examples.ts`](../src/shared/examples.ts) |
| Atlas format `{version, regions[{id,name,x,y}], subs[{sub,region,members,shade,x,y}], cells}` | [`src/shared/atlas.json`](../src/shared/atlas.json) |

Endpoints (all under `/api`, user comes from Reddit, never from the body):

| Call | Request | Response |
|---|---|---|
| `GET /api/health` | | `{ok: true}` |
| `GET /api/day[?dayId=]` | | `DayResponse`: today's 5 clues without answers, my results so far, streak |
| `GET /api/splash` | | `SplashResponse`: day number, players who finished today, my streak and today's total (ADR 0010). Never builds the day, no clue data |
| `POST /api/guess` | `GuessRequest {dayId, round, x, y}` | `GuessResponse`: truth, distance, score, the post's permalink (ADR 0008), crowd pins, done |
| `GET /api/result?dayId=` | | `ResultResponse`: total, rank, players, streak, `commented` (ADR 0007) (409 `not_finished` before round 5) |
| `POST /api/comment` | `CommentRequest {dayId}` | `CommentResponse`: comment id and the spoiler-free text posted as the player (409 `not_finished`, 409 `already_commented`; ADR 0006, posted under the day's daily post per ADR 0009) |

Errors: `ErrorResponse {type:'error', code, message}` with 400/404/409/500.

Changing anything here needs an ADR in `docs/adr/` and the architect's OK (AGENTS.md).
