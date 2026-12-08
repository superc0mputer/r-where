# 0008. The guess result carries a link to the real post
Status: accepted (2026-12-08, architect; issue #52)
## Context
After a round, players want to read the whole post the clue came from: its full text, pictures and comments. That is also how they discover the community. The client only gets the redacted title and the first lines of the body (ClueView), and ADR 0004 keeps everything that names the community on the server until the guess.
## Decision
- `GuessResult` gains `permalink: string | null`: the post's Reddit permalink (`/r/<sub>/comments/…`), or null when the clue has none (sample clues, curated clues without one).
- It is sent only in the guess response and in later results, never in `ClueView`, so it reaches the client after the guess, together with `truth.sub` (ADR 0004 holds).
- After a guess the clue card shows the community's name and an "Open post" link that opens the post on Reddit with `navigateTo`. No link for a null permalink.
- Only a Reddit post path (`/r/<sub>/comments/…`) is ever kept: the server checks every permalink (`redditPermalink` in `src/shared/post-link.ts`) when it builds or reads a result, and the client builds the URL on `https://www.reddit.com` with the same check. Anything else becomes null, so the button can never lead off Reddit, whatever a clue source or stored data holds.
- Results stored before this change have no `permalink`; reading them fills in null.
## Consequences
One field more in the contract, example in `src/shared/examples.ts`. No new Redis keys or API calls: the permalink was already stored with each clue. The answer-leak tests also check that no permalink is sent before the guess.
