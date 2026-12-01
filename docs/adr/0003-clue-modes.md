# 0003. Clue modes fake | cached | live with fallback
Status: accepted (2026-12-01, architect)
## Context
hack-build asks for `MODEL_MODE=fake|cached|live`. We have no LLM; the risky dependency is the Reddit API that supplies clue posts. Judges must always get a good day, even if the API or the scheduler fails.
## Decision
- `fake`: our invented sample clues (`src/shared/fixtures/sample-clues.ts`), labelled "Sample clue". CI, tests, preview.
- `cached`: real posts curated by hand in `src/shared/fixtures/demo-day.json`, bundled. For the demo post.
- `live`: yesterday's top posts from ~15 atlas subs per day via `reddit.getTopPosts`, filtered (NSFW, spoiler, stickied, removed, mod, under 6 words) and redacted.
- Chain: live → cached → fake. The day is fixed in Redis once made, so everyone plays the same 5.
- Mode on Devvit: Redis `config:clueMode`; preview: env `CLUE_MODE`. Default fake.
## Consequences
No empty day ever. A day made from fake clues must never reach judges: before judging, the demo sub runs cached or live, and the tracker checks it.
