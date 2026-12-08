import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import {
  context,
  createServer,
  getServerPort,
  reddit,
} from '@devvit/web/server';
import type { UiResponse, TriggerResponse } from '@devvit/web/shared';
import { ANONYMOUS, createApi } from './app';
import { createGame } from './game';
import { devvitStore } from './store/redis';
import { LIVE_TEST_LOG_PREFIX, liveReport, liveSource } from './clues/live';
import { lastLiveSource, rememberLive } from './clues/last-live';
import { pickPlaylist } from '../shared/playlist';
import { sourcesFor } from './sources';
import { dayIdFor } from '../shared/day';
import {
  clueModeForm,
  getClueMode,
  modeFromForm,
  resetDayForm,
  setClueMode,
} from './config';
import { MEMBERS_LOG_PREFIX, measureMembers, measuredCount } from './measure';
import { ATLAS } from '../shared/atlas';
import { streakFlair } from '../shared/share';
import { postTitle } from '../shared/post-title';

/**
 * Devvit entry. Clue mode lives in Redis key `config:clueMode` (fake|cached|live),
 * default fake until docs/adr/0003 says otherwise for the demo sub.
 */
const topPosts = async (sub: string) =>
  (
    await reddit
      .getTopPosts({ subredditName: sub, timeframe: 'day', limit: 10 })
      .all()
  ).map((p) => ({
    id: p.id,
    title: p.title,
    body: p.body,
    permalink: p.permalink,
    nsfw: p.nsfw,
    spoiler: p.spoiler,
    stickied: p.stickied,
    removed: p.removed,
    distinguishedBy: p.distinguishedBy,
  }));

/** A Reddit post id as stored (t3_…); anything else is ignored. */
const isPostId = (id: string | undefined): id is `t3_${string}` =>
  id !== undefined && /^t3_[a-z0-9]+$/.test(id);

const store = devvitStore();
const live = rememberLive(liveSource(topPosts), store);
const lastLive = lastLiveSource(store);

const gameFor = async () =>
  createGame(store, sourcesFor(await getClueMode(store), live, lastLive));

const createDailyPost = async () => {
  const dayId = dayIdFor(new Date());
  const game = await gameFor();
  await game.ensureDay(dayId);
  const post = await reddit.submitCustomPost({ title: postTitle(dayId) });
  // Result comments for this day go under this post (ADR 0009). The post is
  // up either way: a failed write only means comments use the opened post.
  await game.setDailyPost(dayId, post.id).catch((err: unknown) => {
    console.error('setDailyPost failed', err);
  });
  return post;
};

const app = new Hono();

app.route(
  '/api',
  createApi({
    game: gameFor,
    username: async () => (await reddit.getCurrentUsername()) ?? ANONYMOUS,
    // ADR 0009: the result comment goes under the day's daily post, as the
    // player; under the post being played if the day has none recorded.
    postComment: async (text, dailyPostId) => {
      const postId = isPostId(dailyPostId) ? dailyPostId : context.postId;
      if (!postId) throw new Error('no post in context');
      return (await reddit.submitComment({ id: postId, text, runAs: 'USER' }))
        .id;
    },
    onDayDone: async (user, streak) => {
      const subredditName = context.subredditName;
      if (!subredditName || user === ANONYMOUS) return;
      await reddit.setUserFlair({
        subredditName,
        username: user,
        text: streakFlair(streak),
      });
    },
  }),
);

app.post('/internal/menu/post-create', async (c) => {
  try {
    const post = await createDailyPost();
    return c.json<UiResponse>({
      navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${post.id}`,
    });
  } catch (err) {
    console.error('post-create failed', err);
    return c.json<UiResponse>({ showToast: 'Could not create the post' }, 400);
  }
});

app.post('/internal/menu/clue-mode', async (c) =>
  c.json<UiResponse>({ showForm: clueModeForm(await getClueMode(store)) }),
);

app.post('/internal/form/clue-mode', async (c) => {
  // The menu is moderator-only, but the form endpoint changes app config: check again.
  const user = await reddit.getCurrentUser();
  const sub = context.subredditName;
  const isMod =
    !!user &&
    !!sub &&
    (await user.getModPermissionsForSubreddit(sub)).length > 0;
  if (!isMod)
    return c.json<UiResponse>({ showToast: 'Only moderators can do that' });
  const body: { mode?: unknown } = await c.req.json();
  const mode = modeFromForm(body.mode);
  if (!mode) return c.json<UiResponse>({ showToast: 'Pick a clue mode' });
  await setClueMode(store, mode);
  return c.json<UiResponse>({
    showToast: {
      text: `Clue mode: ${mode}. Applies from the next new day.`,
      appearance: 'success',
    },
  });
});

/** Menus are moderator-only, but form endpoints change data: check again. */
const isModerator = async (): Promise<boolean> => {
  const user = await reddit.getCurrentUser();
  const sub = context.subredditName;
  return (
    !!user &&
    !!sub &&
    (await user.getModPermissionsForSubreddit(sub)).length > 0
  );
};

app.post('/internal/menu/reset-day', async (c) =>
  c.json<UiResponse>({ showForm: resetDayForm(await getClueMode(store)) }),
);

app.post('/internal/form/reset-day', async (c) => {
  if (!(await isModerator()))
    return c.json<UiResponse>({ showToast: 'Only moderators can do that' });
  const body: { confirm?: unknown } = await c.req.json();
  if (body.confirm !== true)
    return c.json<UiResponse>({ showToast: 'Nothing reset: tick the box first' });
  try {
    const day = await (await gameFor()).resetDay(dayIdFor(new Date()));
    console.log(`reset-day ${day.dayId}: rebuilt with ${day.mode} clues`);
    return c.json<UiResponse>({
      showToast: {
        text: `Today's map rebuilt with ${day.mode} clues`,
        appearance: 'success',
      },
    });
  } catch (err) {
    console.error('reset-day failed', err);
    return c.json<UiResponse>({ showToast: 'Reset failed: see logs' });
  }
});

app.post('/internal/menu/measure-atlas', async (c) => {
  // Issue #28: real subscriber counts for the atlas. Read back with `devvit logs`.
  try {
    const result = await measureMembers(
      ATLAS.subs.map((s) => s.sub),
      async (sub) =>
        (await reddit.getSubredditInfoByName(sub)).subscribersCount,
      store,
      new Date(),
    );
    console.log(MEMBERS_LOG_PREFIX + JSON.stringify(result));
    return c.json<UiResponse>({
      showToast: `Measured ${measuredCount(result)} of ${ATLAS.subs.length} subs`,
    });
  } catch (err) {
    console.error('measure-atlas failed', err);
    return c.json<UiResponse>({ showToast: 'Could not measure the atlas' });
  }
});

app.post('/internal/menu/test-live-clues', async (c) => {
  // Issue #10: build a playlist from live posts without saving it; log only.
  try {
    const report = await liveReport(
      topPosts,
      `test-${Date.now()}`,
      pickPlaylist,
    );
    console.log(LIVE_TEST_LOG_PREFIX + JSON.stringify(report));
    return c.json<UiResponse>({
      showToast: `${report.picks.length} clues from ${report.usable} usable of ${report.raw} posts in ${(report.ms / 1000).toFixed(1)} s`,
    });
  } catch (err) {
    console.error('test-live-clues failed', err);
    return c.json<UiResponse>({ showToast: 'Live clues failed: see logs' });
  }
});

app.post('/internal/scheduler/daily-post', async (c) => {
  try {
    const post = await createDailyPost();
    return c.json({ status: 'ok', postId: post.id });
  } catch (err) {
    console.error('daily-post failed', err);
    return c.json({ status: 'error' }, 500);
  }
});

app.post('/internal/triggers/on-app-install', async (c) => {
  try {
    const post = await createDailyPost();
    return c.json<TriggerResponse>({
      status: 'success',
      message: `Created ${post.id}`,
    });
  } catch (err) {
    console.error('install post failed', err);
    return c.json<TriggerResponse>(
      { status: 'error', message: 'Failed to create post' },
      400,
    );
  }
});

serve({ fetch: app.fetch, createServer, port: getServerPort() });
