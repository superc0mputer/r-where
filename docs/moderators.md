# Running r/wheredaily in a subreddit

For moderators of a subreddit that runs the app (today: [r/wheredaily](https://www.reddit.com/r/wheredaily)).

## What happens on its own

- **When the app is installed,** it creates today's post right away. That first day uses sample clues, because new installs start in fake mode.
- **Every day at 00:00 UTC,** it builds a new day and creates a new post titled like `Where Daily #2 - Wednesday, December 9, 2026`. Players' result comments for that day go under this post.
- **Every post opens today's map,** so older posts still work. They just show the current day.

You don't need to do anything day to day.

## The moderator menu

Open the subreddit's **⋯** menu (on desktop, next to the subreddit name; in the app, the top-right menu). Only moderators see these five items.

| Item | What it does | When to use it |
|---|---|---|
| **r/wheredaily: post today's map** | Creates another post for today's map. It doesn't change the day. From then on, today's result comments go under this new post. | If today's post was deleted or you want it at the top again. |
| **r/wheredaily: reset today's map** | Asks for confirmation, then deletes everything played today (scores, crowd pins, leaderboard) and builds today's map again with the current clue mode. Streaks and earlier days stay; comments already posted stay on Reddit. | To switch today to real clues right after setting clue mode to live, e.g. before a demo. Then use **post today's map** for a fresh post. |
| **r/wheredaily: clue mode** | Shows and sets where new days get their clues. | Once, when setting up: choose **live**. |
| **r/wheredaily: test live clues** | Builds a day from live posts without saving it, then shows how many clues it found and how long it took. The details go to the app logs. | To check that live clues work before a real day depends on it. |
| **r/wheredaily: measure atlas** | Reads every map community's member count and writes it to the logs. | Maintainers only, when updating the map sizes. |

## Clue modes

| Mode | Clues come from | Use it for |
|---|---|---|
| **live** | Yesterday's top posts on Reddit, picked automatically | Real play. **Set this.** |
| **cached** | Hand-picked real posts bundled with the app (`src/shared/fixtures/demo-day.json`). Empty in this version, so it falls back to sample clues. | A backup demo, once someone fills the file |
| **fake** | Made-up clues labelled "Sample clue" | Testing only. This is the default after installing. |

A day is built once, the first time anyone opens it or the scheduler runs. Changing the mode affects **the next day that is built**, not a day that already exists. So switch to live before 00:00 UTC to get a live day that night. Or, to get real clues today: set live, then **reset today's map**.

## Before judges or players arrive

1. Set **clue mode** to **live**.
2. After the next 00:00 UTC run, open the new post on a phone and play it through once.
3. Delete older posts (like the one made at install) so players land on the newest one.
4. Make sure the newest post is the one you link to.

## Logs

The app's logs show the daily run, failed API calls and the output of the test and measure items:

```bash
./node_modules/.bin/devvit logs wheredaily --since 1d
```

Run it from the project folder. It keeps streaming new lines; stop it with Ctrl-C.

## If something goes wrong

- **No new post this morning:** check the logs for `daily-post failed`, then use **post today's map**. It builds the day and creates the post; if it fails too, the logs say why.
- **"Sample clue" on a real day:** the mode was fake when the day was built. Set it to live; the next day will be real.
- **A bad clue:** clues can't be swapped once a day exists. Note it and ask a maintainer to add the word to the filter (`GRIM_WORDS` in `src/server/clues/live.ts`) and deploy, for future days.
