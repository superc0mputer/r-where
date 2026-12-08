import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApi } from '../src/server/app';
import { createGame } from '../src/server/game';
import { memoryStore } from '../src/server/store/memory';
import { sourcesFor } from '../src/server/sources';
import type { SplashResponse } from '../src/shared/api';
import { ATLAS } from '../src/shared/atlas';

const DAY = '2026-12-10';

const setup = () => {
  const store = memoryStore();
  const game = createGame(store, sourcesFor('fake'));
  let user = 'erin';
  const api = createApi({
    game: async () => game,
    username: async () => user,
    now: () => new Date(`${DAY}T12:00:00Z`),
  });
  const splash = async (): Promise<SplashResponse> => {
    const body: SplashResponse = await (await api.request('/splash')).json();
    return body;
  };
  const playAll = async () => {
    const s = ATLAS.subs[0];
    for (let round = 0; round < 5; round++)
      await api.request('/guess', {
        method: 'POST',
        body: JSON.stringify({ dayId: DAY, round, x: s?.x, y: s?.y }),
        headers: { 'Content-Type': 'application/json' },
      });
  };
  return { store, splash, playAll, as: (u: string) => (user = u) };
};

void test('splash: day number, no players, no streak, no total before anyone plays', async () => {
  const { splash, store } = setup();
  const s = await splash();
  assert.deepEqual(s, {
    type: 'splash',
    dayId: DAY,
    dayNumber: 3,
    players: 0,
    me: { streak: 0, total: null },
  });
  // A feed impression must not build the day (no Reddit calls).
  assert.equal(await store.get(`day:${DAY}`), undefined);
});

void test('splash: counts finished players and shows my total and streak, never clue data', async () => {
  const { splash, playAll, as } = setup();
  await playAll();
  as('frank');
  await playAll();
  const s = await splash();
  assert.equal(s.players, 2);
  assert.equal(s.me.streak, 1);
  assert.ok(typeof s.me.total === 'number' && s.me.total > 0);
  const text = JSON.stringify(s);
  for (const sub of ATLAS.subs) assert.ok(!text.includes(`"${sub.sub}"`), sub.sub);
  assert.ok(!/title|permalink|truth/.test(text));
});

void test('splash: a streak whose last day is older than yesterday reads 0', async () => {
  const { splash, store } = setup();
  await store.hSet('streak:erin', { last: '2026-12-05', count: '7' });
  assert.equal((await splash()).me.streak, 0);
  await store.hSet('streak:erin', { last: '2026-12-09', count: '7' });
  assert.equal((await splash()).me.streak, 7);
});

void test('splash: logged-out viewers never see a shared score or streak', async () => {
  const { splash, playAll, as } = setup();
  as('anonymous');
  await playAll();
  const s = await splash();
  assert.deepEqual(s.me, { streak: 0, total: null });
});
