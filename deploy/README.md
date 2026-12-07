# Deploy

There is no server of our own: Reddit hosts the app.

1. Once per machine: `npm run login` (opens a browser for the Reddit account that owns the app).
2. `make deploy` runs `make check`, then `devvit upload`.
3. Install the app on the test subreddit (fewer than 200 members), then use the subreddit menu "r/wheredaily: post today's map", or wait for the 00:00 UTC scheduler.
4. Smoke: open the post on phone and desktop and play one round. `scripts/smoke.sh` covers the API through the local preview, since Devvit's API is not callable from outside Reddit.
5. Tag the last good upload: `git tag deploy-<version>`.

Clue mode on Devvit: Redis key `config:clueMode` (fake|cached|live). Default fake. A menu item to switch it is on the tracker.
