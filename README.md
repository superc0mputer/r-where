# r/wheredaily

A daily map game on Reddit. Every day, five real posts from yesterday. Read one, drop a pin on the atlas where you think it was posted, and score by how close you land. Then see where everyone else pinned.

Built with Devvit Web for Reddit's Game of the Day hackathon. Status: skeleton (sample clues only).

## How to play
1. Open today's post and tap **Unfold today's map**.
2. Read the clue. Tap the map where you think it was posted. Tap again to move the pin.
3. **Lock pin**: the true community appears, with your score (up to 5,000) and other players' pins.
4. After five posts, see your total, your rank today and your streak. A new map unfolds at 00:00 UTC.

## Run it (under 10 minutes)
Needs Node 24+.

```bash
npm install
make check     # types, lint, tests, build
make preview   # http://localhost:5174 with sample clues, no Reddit account needed
make smoke     # in a second terminal, while preview runs
```

On Reddit: `npm run login` once, then `make dev` (live playtest) or `make deploy` (upload). See [deploy/README.md](deploy/README.md).

Note: the folder name `r:where` contains a colon, which breaks `npx` and npm's PATH. All scripts call `./node_modules/.bin/...` directly, so `make` and `npm run` work. Renaming the folder to `r-where` avoids it entirely.

## Docs
[AGENTS.md](AGENTS.md) · [DESIGN.md](DESIGN.md) · [contracts](contracts/README.md) · [ADRs](docs/adr/) · [CLAIMS.md](CLAIMS.md) · [issues](https://github.com/superc0mputer/r-where/issues)

## Credits
Atlas: our own hand-made layout (ADR 0002). Template: Reddit's devvit-template-react (BSD-3-Clause).
