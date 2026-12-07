# How r/wheredaily works

A plain-language tour of what happens behind the game. For the exact decisions, see the [decision records](adr/).

## Where the app runs

r/wheredaily is a Devvit Web app: Reddit hosts it, and there is no server of our own. Each day's game is an interactive post. Inside the post runs a small web page (React). It talks to the app's own server code (Hono on Devvit), which keeps everything in Reddit's Redis database.

## How a day is made

Every day at 00:00 UTC, Reddit's scheduler starts the app and it:

1. **Picks 15 communities** from the map, a different random set each day.
2. **Reads yesterday's top posts** from each of them through the Reddit API.
3. **Throws out posts that make bad clues:** NSFW, spoilers, pinned and removed posts, moderator posts, titles under six words, and anything with grim topics or swearing in the title or the first lines.
4. **Hides the answer.** The community's name, its nicknames ("F1" for r/formula1) and its acronyms ("AITA", "TIL") are blanked out, and Markdown is turned into plain text.
5. **Picks five clues:** one per community, from five different continents where possible. The pick is seeded by the date, so it is the same for everyone.
6. **Saves the day** in Redis and creates the day's post in r/wheredaily.

Nobody chooses the clues by hand. Building a day takes 1 to 2 seconds (claim C-09 in [CLAIMS.md](../CLAIMS.md)).

### If Reddit's API fails

The game never shows an empty day. It falls back in this order:

1. **Live:** yesterday's top posts, as above.
2. **Last good pool:** real posts from the last day the API worked (at most 3 days old), without any clue used in the past 7 days.
3. **Curated:** a fixed set of real posts bundled with the app.
4. **Sample clues:** made-up clues, clearly labelled "Sample clue". These are meant for testing only.

## The map

The map is our own. We picked 138 communities, sorted them into 13 topic continents, and put related communities next to each other. A script lays them out on a hexagon grid and turns each community into a country. A country's area follows its real number of members, measured from the Reddit API on 7 Dec 2026 (claim C-08). 111 of 121 pairs of related communities share a border (claim C-05).

## Scoring

The map is 1,000 by 700 units. A pin inside the right country scores 5,000. Anywhere else the score is 5,000 × e^(−distance / 200), measured from the centre of the right country, and capped at 4,999. A pin 200 units away scores about 1,840.

## Fair play

- **The answer stays on the server.** Before you lock your pin, your phone only receives the clue text. The community comes back only with your score, so you can't find it by looking at the page's data.
- **Everyone gets the same five posts** each day, in the same order.
- **One guess per round.** The server refuses a second guess for a round you already played.

## Crowd, rank and streaks

- **Crowd glow:** after you lock a pin, you see everyone's pins for that round as a heatmap, without names.
- **Rank:** a leaderboard per day, by total score.
- **Streak:** finishing on the next UTC day adds one; missing a day resets it.

## What the app stores and posts

- **Stored in Redis:** your Reddit username, your pins and scores for each day, your streak, the day's leaderboard, and whether you posted your result comment.
- **Posted as you, only when you tap "Comment my result":** one spoiler-free comment under today's post, once per day.
- **Set for you when you finish a day:** your user flair in r/wheredaily, showing your streak. It replaces any flair you had in r/wheredaily.
- **Nothing leaves Reddit.** The app calls no outside services.
