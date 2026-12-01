# 0001. One Devvit Web package with a pure engine behind ports
Status: accepted (2026-12-01, architect)
## Context
Devvit Web expects one package: `devvit.json` at the root, `src/client` (webview) and `src/server` (serverless Node). The hack-build layout (`apps/web`, `apps/api`, `contracts/`) assumes separate services. Judges only play the post on Reddit.
## Decision
- Keep Reddit's React template layout. `src/client` = web lane, `src/server` = API lane, `src/shared` = engine and contract.
- The contract is TypeScript types in `src/shared/api.ts` plus `examples.ts` checked with `satisfies`; `contracts/README.md` points there.
- Devvit globals (`redis`, `reddit`, `context`) only in `src/server/index.ts` and `store/redis.ts`. The engine uses `Store` and `ClueSource` ports.
- No Tailwind: plain CSS with tokens (DESIGN.md).
## Consequences
Tests, CI and a local preview run the real engine without Reddit. One build, one deploy (`devvit upload`). We give up OpenAPI tooling; there is only one consumer.
