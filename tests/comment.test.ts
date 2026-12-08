import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApi } from '../src/server/app';
import { createGame } from '../src/server/game';
import { memoryStore } from '../src/server/store/memory';
import { sourcesFor } from '../src/server/sources';
import type { CommentResponse, ErrorResponse, ResultResponse } from '../src/shared/api';
import { exampleComment } from '../src/shared/examples';
import {
  bandFor,
  shareText,
  squareFor,
  streakFlair,
} from '../src/shared/share';
import { ATLAS } from '../src/shared/atlas';

const DAY = '2026-12-02';
const json = (body: unknown) => ({
  method: 'POST',
  body: JSON.stringify(body),
  headers: { 'Content-Type': 'application/json' },
});

const setup = (withComments = true) => {
  const game = createGame(memoryStore(), sourcesFor('fake'));
  const posted: string[] = [];
  const flairs: Array<[string, number]> = [];
  const api = createApi({
    game: async () => game,
    username: async () => 'alice',
    now: () => new Date(`${DAY}T12:00:00Z`),
    ...(withComments
      ? {
          postComment: async (text: string) => {
            posted.push(text);
            return `t1_${posted.length}`;
          },
        }
      : {}),
    onDayDone: async (user, streak) => {
      flairs.push([user, streak]);
    },
  });
  const playAll = async () => {
    const s = ATLAS.subs[0];
    for (let round = 0; round < 5; round++)
      await api.request('/guess', json({ dayId: DAY, round, x: s?.x, y: s?.y }));
  };
  return { api, posted, flairs, playAll };
};

void test('comment: refused before the day is finished', async () => {
  const { api, posted } = setup();
  const res = await api.request('/comment', json({ dayId: DAY }));
  assert.equal(res.status, 409);
  assert.equal(((await res.json()) as ErrorResponse).code, 'not_finished');
  assert.equal(posted.length, 0);
});

void test('comment: posts a spoiler-free result once, then already_commented', async () => {
  const { api, posted, playAll } = setup();
  await playAll();
  const res = await api.request('/comment', json({ dayId: DAY }));
  assert.equal(res.status, 200);
  const body = (await res.json()) as CommentResponse;
  assert.deepEqual(Object.keys(body).sort(), Object.keys(exampleComment).sort());
  assert.equal(body.text, posted[0]);
  assert.match(body.text, /^r\/wheredaily 2026-12-02 · [\d,]+ \/ 25,000/);
  // Spoiler-free: no sub from the atlas appears in the text.
  for (const s of ATLAS.subs)
    assert.ok(!body.text.includes(`r/${s.sub}`), `names r/${s.sub}`);
  const again = await api.request('/comment', json({ dayId: DAY }));
  assert.equal(again.status, 409);
  assert.equal(((await again.json()) as ErrorResponse).code, 'already_commented');
  assert.equal(posted.length, 1);
});

void test('result says commented only after the comment is posted (#42)', async () => {
  const { api, playAll } = setup();
  await playAll();
  const result = async () =>
    ((await (await api.request(`/result?dayId=${DAY}`)).json()) as ResultResponse).commented;
  assert.equal(await result(), false);
  await api.request('/comment', json({ dayId: DAY }));
  assert.equal(await result(), true);
});

void test('result is not commented while a post failed and its claim was released', async () => {
  const game = createGame(memoryStore(), sourcesFor('fake'));
  const api = createApi({
    game: async () => game,
    username: async () => 'alice',
    now: () => new Date(`${DAY}T12:00:00Z`),
    postComment: async () => {
      throw new Error('reddit down');
    },
  });
  const s = ATLAS.subs[0];
  for (let round = 0; round < 5; round++)
    await api.request('/guess', json({ dayId: DAY, round, x: s?.x, y: s?.y }));
  assert.equal((await api.request('/comment', json({ dayId: DAY }))).status, 500);
  const r = (await (await api.request(`/result?dayId=${DAY}`)).json()) as ResultResponse;
  assert.equal(r.commented, false);
});

void test('comment: bad body is 400, no poster (preview without Reddit) is 404', async () => {
  const { api } = setup();
  assert.equal((await api.request('/comment', json({}))).status, 400);
  const none = setup(false);
  await none.playAll();
  assert.equal((await none.api.request('/comment', json({ dayId: DAY }))).status, 404);
});

void test('flair hook runs once, after the last round, with the streak', async () => {
  const { flairs, playAll } = setup();
  await playAll();
  assert.deepEqual(flairs, [['alice', 1]]);
});

void test('share text: squares by score, singular streak, no commas in flair', () => {
  assert.equal(squareFor(5000), '🟩');
  assert.equal(squareFor(2500), '🟨');
  assert.equal(squareFor(100), '🟥');
  // The game's hexagons use the same bands as the comment's squares.
  assert.equal(bandFor(4000), 'high');
  assert.equal(bandFor(3999), 'mid');
  assert.equal(bandFor(2000), 'mid');
  assert.equal(bandFor(1999), 'low');
  const r: ResultResponse = {
    type: 'result',
    dayId: DAY,
    total: 12345,
    maxTotal: 25000,
    rank: 1,
    players: 2,
    streak: 1,
    commented: false,
    results: [4500, 3000, 0, 5000, 1000].map((score, round) => ({
      round,
      score,
      pin: { x: 0, y: 0 },
      truth: { sub: 'Plumbing', region: 'home', x: 0, y: 0 },
      nearest: 'Plumbing',
      distance: 0,
      permalink: null,
    })),
  };
  assert.equal(
    shareText(r),
    'r/wheredaily 2026-12-02 · 12,345 / 25,000\n\n🟩🟨🟥🟩🟥\n\n🔥 1-day streak · rank 1 of 2',
  );
  assert.ok(!streakFlair(1234).includes(','));
});

const playDay = async (api: ReturnType<typeof createApi>) => {
  const s = ATLAS.subs[0];
  for (let round = 0; round < 5; round++)
    await api.request('/guess', json({ dayId: DAY, round, x: s?.x, y: s?.y }));
};

void test('comment: a double tap posts only one comment', async () => {
  const game = createGame(memoryStore(), sourcesFor('fake'));
  const posted: string[] = [];
  const api = createApi({
    game: async () => game,
    username: async () => 'alice',
    postComment: async (text) => {
      await new Promise((r) => setTimeout(r, 20));
      posted.push(text);
      return 't1_x';
    },
  });
  await playDay(api);
  const [a, b] = await Promise.all([
    api.request('/comment', json({ dayId: DAY })),
    api.request('/comment', json({ dayId: DAY })),
  ]);
  assert.deepEqual([a.status, b.status].sort(), [200, 409]);
  assert.equal(posted.length, 1);
});

void test('comment: a failed post can be retried; logged-out players are refused', async () => {
  const game = createGame(memoryStore(), sourcesFor('fake'));
  let fail = true;
  let user = 'bob';
  const api = createApi({
    game: async () => game,
    username: async () => user,
    postComment: async () => {
      if (fail) throw new Error('reddit down');
      return 't1_y';
    },
  });
  await playDay(api);
  assert.equal((await api.request('/comment', json({ dayId: DAY }))).status, 500);
  fail = false;
  assert.equal((await api.request('/comment', json({ dayId: DAY }))).status, 200);
  user = 'anonymous';
  await playDay(api);
  assert.equal((await api.request('/comment', json({ dayId: DAY }))).status, 404);
});

void test('a failing flair hook never fails the last guess', async () => {
  const game = createGame(memoryStore(), sourcesFor('fake'));
  const api = createApi({
    game: async () => game,
    username: async () => 'carol',
    onDayDone: async () => {
      throw new Error('no flair permission');
    },
  });
  const s = ATLAS.subs[0];
  let last = 0;
  for (let round = 0; round < 5; round++)
    last = (await api.request('/guess', json({ dayId: DAY, round, x: s?.x, y: s?.y }))).status;
  assert.equal(last, 200);
});

void test('comment: goes under the day’s daily post when one is recorded (ADR 0009)', async () => {
  const game = createGame(memoryStore(), sourcesFor('fake'));
  const targets: Array<string | undefined> = [];
  let user = 'carol';
  const api = createApi({
    game: async () => game,
    username: async () => user,
    postComment: async (_text, dailyPostId) => {
      targets.push(dailyPostId);
      return `t1_${targets.length}`;
    },
  });
  // No daily post recorded (e.g. made before this change): the opened post.
  await playDay(api);
  assert.equal((await api.request('/comment', json({ dayId: DAY }))).status, 200);
  // The day's post is recorded; a later re-post for the day replaces it.
  await game.setDailyPost(DAY, 't3_first');
  await game.setDailyPost(DAY, 't3_today');
  user = 'dave';
  await playDay(api);
  assert.equal((await api.request('/comment', json({ dayId: DAY }))).status, 200);
  assert.deepEqual(targets, [undefined, 't3_today']);
});
