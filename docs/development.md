# Developing r/wheredaily

How to run, test, change and ship the app. The rules for contributors (and coding agents) are in [AGENTS.md](../AGENTS.md); the look is fixed in [DESIGN.md](../DESIGN.md).

## Setup

Needs Node 24 or newer.

```bash
npm install
make check     # types, lint, tests and build
make preview   # http://localhost:5174 with sample clues, no Reddit account needed
```

> The project folder is called `r:where`. The colon breaks `npx` and npm's PATH, so every script calls `./node_modules/.bin/...` directly. Use `make` or `npm run`, never `npx`.

## Commands

| Command | What it does |
|---|---|
| `make check` | Type-check, lint, run all tests, build. Must pass before every merge. |
| `make test` | Tests only (`node:test` via tsx, `CLUE_MODE=fake`). |
| `make preview` | Builds and serves the game locally with sample clues. Comments are printed, not posted. |
| `make smoke` | Plays one full day against a running preview. |
| `make atlas` | Rebuilds `src/shared/atlas.json` from `scripts/atlas-source.json`. |
| `make deploy` | Runs `make check`, then uploads a new version to Reddit. |
| `make dev` | Live playtest on Reddit while you edit. |

## Project layout

| Folder | What lives there |
|---|---|
| `src/shared/` | The game itself, with no Reddit code: API contract, map, scoring, daily playlist, hiding names. |
| `src/server/` | The engine (`game.ts`), the `/api` routes (`app.ts`), clue sources and the Devvit wiring (`index.ts`). |
| `src/client/` | The web page inside the post: the splash in the feed, the game, the map. |
| `tests/` | All tests. They never call the Reddit API. |
| `scripts/` | Local preview, map builder, member count import, and the art generators. |
| `docs/` | These guides, decision records, brand and media files. |

## Shipping to Reddit

1. Once per machine: `npm run login` (opens a browser for the Reddit account that owns the app).
2. First time only: install the app on the test subreddit (fewer than 200 members), `./node_modules/.bin/devvit install wheredaily`.
3. `make deploy`. The test subreddit, r/wheredaily, picks up the new version.
4. Open a post on a phone and play a round.
5. Optional: tag it, `git tag deploy-<version>`.

The app stays private during the hackathon. Don't submit it for publishing.

`make deploy` also uploads README.md, which becomes the app's page on developers.reddit.com. That page renders plain Markdown only: no HTML tags, no Mermaid, and no repo-relative paths. Keep README.md in plain Markdown with absolute GitHub URLs for links and images. Its images load only while the repo is public.

## Changing the API

The client and server only talk through `src/shared/api.ts`, with one example per call in `src/shared/examples.ts`. A change there needs a decision record in `docs/adr/` and the architect's OK. See [contracts/README.md](../contracts/README.md).

## Updating the map sizes

1. On Reddit, in the moderator menu: **r/wheredaily: measure atlas**.
2. `./node_modules/.bin/devvit logs wheredaily --since 15m > measure.log`, then stop it with Ctrl-C.
3. `./node_modules/.bin/tsx scripts/apply-members.ts measure.log`
4. `make atlas`, then check the result in the preview (the feed splash draws the same map, so it updates too). Delete `measure.log` afterwards.

## Art

The icon, banners, feature map and Devpost thumbnail are drawn by scripts. They need macOS (`qlmanage`) and Pillow. Run them in this order, because the later ones use the icon:

```bash
python3 scripts/make-icon.py         # assets/icon.png, docs/brand/subreddit-icon.png
python3 scripts/make-banner.py       # docs/brand/reddit-banner.png, README header and footer
python3 scripts/make-feature-map.py  # docs/media/feature-map.png, docs/media/thumbnail.png
```

The developers.reddit.com listing assets (`docs/media/promo/`: 14 s video, fallback, tile, icon) and the same video as a GIF for Devpost (`devpost.gif`) also use real screens of the game. Capture them first, with the preview running:

```bash
make preview                                   # in another terminal
./node_modules/.bin/tsx scripts/capture-promo.ts  # the map and result screen, via headless Chrome
python3 scripts/make-promo.py                  # frames, the MP4 via scripts/encode-mp4.swift (no ffmpeg), then the GIF
```

The GIF holds the sky still, so it stays under 4 MB. The captures come from a sample day, so they show no clue text: the map is cropped to the map area, and the result screen shows only communities and scores.

Only `assets/icon.png` belongs in `assets/`: Devvit uploads that whole folder with every version.

## Numbers

Any number we show publicly (README, Devpost, video) needs a row in [CLAIMS.md](../CLAIMS.md) with the command that produced it.
