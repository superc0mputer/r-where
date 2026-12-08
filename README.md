![r/wheredaily: read a real post, pin where it was posted](https://raw.githubusercontent.com/superc0mputer/r-where/main/docs/media/readme-banner.png)

**Read a real Reddit post from yesterday. Pin where it was posted. See where everyone else pinned.**

[![CI](https://github.com/superc0mputer/r-where/actions/workflows/ci.yml/badge.svg)](https://github.com/superc0mputer/r-where/actions/workflows/ci.yml)
[![Play on Reddit](https://img.shields.io/badge/play-r%2Fwheredaily-ff4500)](https://www.reddit.com/r/wheredaily)
[![Reddit Game of the Day 2026](https://img.shields.io/badge/hackathon-Reddit%20Game%20of%20the%20Day%202026-115bca)](https://redditgameofday2026.devpost.com/)
[![Devvit Web](https://img.shields.io/badge/built%20with-Devvit%20Web-0f1a1c)](https://developers.reddit.com/apps/rwheredaily)


Built for Reddit's **Game of the Day** hackathon 2026, as an Interactive Post on Devvit Web.

**One rule:** every clue is a real post from yesterday, and you answer with a pin, never by typing.

## Play

Open the day's post in [r/wheredaily](https://www.reddit.com/r/wheredaily) on the Reddit app or on reddit.com.

1. The post shows the day's number, how many people played today and your streak. Tap **Play today's map**, then read the clue: the title of a post from yesterday, with the community's name hidden.
2. Tap the map where you think it was posted. Every country is a community, every continent a topic.
3. **Lock pin.** The true community lights up, with your score out of 5,000 and other players' pins. **Open post** takes you to the real post.
4. After five posts: your total, your rank today and your streak. A new map comes at 00:00 UTC.

## What it does

- **Real posts, every day, by itself.** At 00:00 UTC the scheduler takes yesterday's top posts from 15 communities on the map and picks five. Nobody hand-picks the clues.
- **A map of Reddit you can read.** 138 communities drawn as countries, sized by their measured subscriber counts and grouped into 13 topic continents.
- **Fair clues.** The community's name, its nicknames ("F1", "Stardew Valley") and its acronyms ("AITA", "TIL") are hidden. NSFW, spoiler, mod, removed and grim posts never become clues.
- **Score by distance.** A pin inside the right country scores the full 5,000. Elsewhere the score falls with distance.
- **Play together.** Everyone gets the same five posts. See the crowd's pins after each round, your rank at the end, and keep a streak.
- **Share without spoilers.** Post your result as a comment, one square per round, never a community's name. A streak flair shows in the sub.

## How it works

1. **00:00 UTC:** the scheduler takes yesterday's top posts from the Reddit API, filters them, hides the community names and picks five.
2. **Redis** stores the day, every guess and every streak.
3. **The post** (a React webview) asks the server for the day: clue titles only, never the answers.
4. **Each guess** goes to the server, which sends back the true community, the score and the crowd's pins.
5. **Comment my result** posts the result to the day's thread through the Reddit API.

The client is a React webview inside the post. The server is a Hono app on Devvit with Redis. A day is built once, saved in Redis and played by everyone. The answer never reaches the client before the guess: the day call returns titles only, and the guess call returns the truth with the score.

If the Reddit API fails, the day is built from the last good set of live posts (at most 3 days old), minus anything used in the past 7 days. If none is left it uses sample clues, which are marked as such on screen. (A slot for hand-picked real posts sits in between, but it is empty in this version.) Decisions are in [docs/adr/](https://github.com/superc0mputer/r-where/tree/main/docs/adr/), the API contract in [contracts/](https://github.com/superc0mputer/r-where/blob/main/contracts/README.md).

## Results

| ID | What | Result |
|---|---|---|
| C-08 | Country area follows measured subscriber counts | 138 of 138 communities measured from the Reddit API (7 Dec 2026) |
| C-05 | Related communities share a border on the map | 111 of 121 hand-picked neighbour pairs (92%) |
| C-09 | Time to build a day from live Reddit posts | 1.1 to 2.0 s, 8 runs on Reddit |

Every number comes from [CLAIMS.md](https://github.com/superc0mputer/r-where/blob/main/CLAIMS.md), with the command that produced it.

## Quick start

Needs Node 24+. No Reddit account needed for the local preview.

```bash
npm install
make check     # types, lint, tests, build
make preview   # http://localhost:5174 with sample clues
```

On Reddit: `npm run login` once, then `make deploy`. Steps in the [development guide](https://github.com/superc0mputer/r-where/blob/main/docs/development.md#shipping-to-reddit).

The local preview uses sample clues, marked "Sample clue" on screen. Real posts need Reddit: in the sub's mod menu, set **r/wheredaily: clue mode** to `live`.

## Configuration

| Variable | Default | What |
|---|---|---|
| `CLUE_MODE` | `fake` | Preview only. `fake` uses sample clues. On Reddit the mode is set from the mod menu. |
| `PORT` | `5174` | Port of the local preview. |

## Docs

| Guide | For |
|---|---|
| [How to play](https://github.com/superc0mputer/r-where/blob/main/docs/how-to-play.md) | Players: rounds, scoring, result card, streaks |
| [How it works](https://github.com/superc0mputer/r-where/blob/main/docs/how-it-works.md) | Judges and the curious: how a day is made, the map, fair play, what is stored |
| [Moderators](https://github.com/superc0mputer/r-where/blob/main/docs/moderators.md) | Running the app in a subreddit: daily post, menu, clue modes |
| [Development](https://github.com/superc0mputer/r-where/blob/main/docs/development.md) | Setup, commands, shipping, map and art updates |

For contributors: [AGENTS.md](https://github.com/superc0mputer/r-where/blob/main/AGENTS.md) · [DESIGN.md](https://github.com/superc0mputer/r-where/blob/main/DESIGN.md) · [Contract](https://github.com/superc0mputer/r-where/blob/main/contracts/README.md) · [ADRs](https://github.com/superc0mputer/r-where/tree/main/docs/adr/) · [CLAIMS.md](https://github.com/superc0mputer/r-where/blob/main/CLAIMS.md) · [Issues](https://github.com/superc0mputer/r-where/issues)

## Team

| | Role |
|---|---|
| [superc0mputer](https://github.com/superc0mputer) | Architecture, Reddit integration, data |
| [Vulture2001](https://github.com/Vulture2001) | Map, reveal and result screens |

## Credits

Map: our own atlas, laid out by `make atlas` from a hand-made source ([ADR 0005](https://github.com/superc0mputer/r-where/blob/main/docs/adr/0005-country-map.md)). Template: Reddit's devvit-template-react (BSD-3-Clause).

![](https://raw.githubusercontent.com/superc0mputer/r-where/main/docs/media/readme-footer.png)
