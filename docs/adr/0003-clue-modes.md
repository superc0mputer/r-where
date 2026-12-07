# 0003. Clue modes fake | cached | live with fallback
Status: accepted (2026-12-01, architect)
## Context
hack-build asks for `MODEL_MODE=fake|cached|live`. We have no LLM; the risky dependency is the Reddit API that supplies clue posts. Judges must always get a good day, even if the API or the scheduler fails.
## Decision
- `fake`: our invented sample clues (`src/shared/fixtures/sample-clues.ts`), labelled "Sample clue". CI, tests, preview.
- `cached`: real posts curated by hand in `src/shared/fixtures/demo-day.json`, bundled. For the demo post.
- `live`: yesterday's top posts from ~15 atlas subs per day via `reddit.getTopPosts`, filtered (NSFW, spoiler, stickied, removed, mod, under 6 words) and redacted.
- Chain: live → last live pool → cached → fake. The day is fixed in Redis once made, so everyone plays the same 5.
- Last live pool (issue #10, 2026-12-07): every live pool that can fill a day is saved in Redis `pool:lastLive`. If the API fails, the next day is picked from that pool minus yesterday's clues, so a real day still appears without hand-picking. Its clues stay `mode: 'live'` (they are real posts); the contract is unchanged.
- Moderator menu "test live clues" builds a playlist from live posts without saving it and logs the picks and timing, to check quality before a real day is made.
- Mode on Devvit: Redis `config:clueMode`; preview: env `CLUE_MODE`. Default fake.
## Consequences
No empty day ever. A day made from fake clues must never reach judges: before judging, the demo sub runs cached or live, and the tracker checks it.
