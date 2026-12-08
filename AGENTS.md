# AGENTS.md
Read first: the GitHub issue you're working on, DESIGN.md for any UI, the ADRs your change touches. Planning notes (strategy, build plan, playtests, outreach) are local only, in `.claude/plan/` (git-ignored); ask the architect if you need them.

## What this is
r/wheredaily: a daily Devvit Web game. Read a real post from yesterday, drop a pin on our atlas of communities, score by distance, then see where everyone else pinned.

## Rules
- Build only what a GitHub issue assigned to you asks for. New work needs an issue first.
- Code against the contract: `src/shared/api.ts` + `src/shared/examples.ts` (see contracts/README.md). A contract change needs an ADR and the architect's approval.
- Every change: tests, `make check` green, then a review pass by a fresh agent session before merge.
- `CLUE_MODE=fake` in tests and CI. Never call the Reddit API from tests.
- Never send the answer (`sub`) to the client before the guess. Tests check this.
- Fake clues are labelled "Sample clue" and never appear in the demo post, screenshots or claims.
- Never commit or bundle anvaka's map-of-reddit-data unless the architect confirms written permission (ADR 0002).
- Never commit secrets; new variables go into .env.example.
- A decision another lane needs becomes docs/adr/NNNN-<slug>.md in the same PR.
- Any number you report publicly needs the command that produced it, in the PR that adds it.
- Commit messages: an imperative sentence saying what changed.

## Devvit Web rules (from Reddit's template)
- Server code (`src/server`) gets `redis`, `reddit`, `context` from `@devvit/web/server`, but only in `index.ts` and `store/redis.ts`. Everything else goes through the ports in `server/ports.ts`, so tests and the preview run the same code.
- Client code runs in an iframe on reddit.com: use `navigateTo` and `showToast` from `@devvit/web/client`, not `window.location` or `alert`. No inline scripts.
- `splash.html` is the inline feed view: keep it tiny. The map lives in `game.html`.
- New menu items, scheduler tasks or triggers need their entry in `devvit.json`.
- Do not use `@devvit/public-api` or blocks code.
- Prefer type aliases, named exports, no type casts in new code.

## Layout
| Path | What |
|---|---|
| `src/shared/` | engine: contract, atlas, scoring, playlist, redaction (pure, no Devvit) |
| `src/server/` | `game.ts` (engine over Store/ClueSource ports), `app.ts` (/api routes), `index.ts` (Devvit wiring) |
| `src/client/` | webview (React): `splash`, `game`, `components/AtlasMap` |
| `tests/` | node:test via tsx |
| `scripts/` | `preview.ts` (local server, fake clues), `smoke.sh` |

## Commands
make dev | make preview | make check | make test | make eval | make deploy | make smoke
(npm scripts call `./node_modules/.bin/...` because the folder name contains ':'.)

## Lanes and owners
GitHub issues: labels `arch`, `web`, `data`, `story` are the lanes; milestones are the phases. PRs say `Closes #<n>`.
