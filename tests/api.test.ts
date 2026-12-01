import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApi } from '../src/server/app';
import { createGame } from '../src/server/game';
import { memoryStore } from '../src/server/store/memory';
import { sourcesFor } from '../src/server/sources';
import { liveSource, isUsable, toClue } from '../src/server/clues/live';
import { findSub } from '../src/shared/atlas';
import type {
  DayResponse,
  ErrorResponse,
  GuessResponse,
  ResultResponse,
} from '../src/shared/api';
import {
  exampleDay,
  exampleGuess,
  exampleResult,
} from '../src/shared/examples';

const DAY = '2026-12-02';
const setup = () => {
  const store = memoryStore();
  const game = createGame(store, sourcesFor('fake'));
  let user = 'alice';
  const api = createApi({
    game: async () => game,
    username: async () => user,
    now: () => new Date(`${DAY}T12:00:00Z`),
  });
  return { api, store, setUser: (u: string) => (user = u) };
};
const post = (body: unknown) => ({
  method: 'POST',
  body: JSON.stringify(body),
  headers: { 'Content-Type': 'application/json' },
});
const keys = (o: object) => Object.keys(o).sort();

void test('full day loop: day -> 5 guesses -> result, with crowd and rank', async () => {
  const { api, setUser } = setup();
  const day = (await (await api.request('/day')).json()) as DayResponse;
  assert.deepEqual(keys(day), keys(exampleDay));
  assert.equal(day.dayId, DAY);
  assert.equal(day.rounds.length, 5);
  assert.ok(
    day.rounds.every((r) => !('sub' in r)),
    'clues must not leak the answer',
  );

  for (const u of ['alice', 'bob']) {
    setUser(u);
    for (let round = 0; round < 5; round++) {
      const res = await api.request(
        '/guess',
        post({ dayId: DAY, round, x: u === 'alice' ? 400 : 100, y: 350 }),
      );
      assert.equal(res.status, 200);
      const g = (await res.json()) as GuessResponse;
      assert.deepEqual(keys(g), keys(exampleGuess));
      assert.equal(g.done, round === 4);
      if (u === 'bob') assert.equal(g.crowd.n, 2);
    }
  }
  const r = (await (
    await api.request(`/result?dayId=${DAY}`)
  ).json()) as ResultResponse;
  assert.deepEqual(keys(r), keys(exampleResult));
  assert.equal(r.players, 2);
  assert.equal(r.streak, 1);
  assert.ok(r.rank === 1 || r.rank === 2);
});

void test('guess errors: bad body, out of order, duplicate, result before finish', async () => {
  const { api } = setup();
  const err = async (
    res: Response,
    status: number,
    code: ErrorResponse['code'],
  ) => {
    assert.equal(res.status, status);
    assert.equal(((await res.json()) as ErrorResponse).code, code);
  };
  await err(await api.request('/guess', post({ nope: 1 })), 400, 'bad_request');
  await err(
    await api.request('/guess', post({ dayId: DAY, round: 0, x: -5, y: 1 })),
    400,
    'bad_request',
  );
  await err(
    await api.request('/guess', post({ dayId: DAY, round: 2, x: 5, y: 5 })),
    409,
    'out_of_order',
  );
  assert.equal(
    (await api.request('/guess', post({ dayId: DAY, round: 0, x: 5, y: 5 })))
      .status,
    200,
  );
  await err(
    await api.request('/guess', post({ dayId: DAY, round: 0, x: 5, y: 5 })),
    409,
    'already_guessed',
  );
  await err(await api.request(`/result?dayId=${DAY}`), 409, 'not_finished');
});

void test('streak grows on consecutive days and resets after a gap', async () => {
  const store = memoryStore();
  const game = createGame(store, sourcesFor('fake'));
  const play = async (dayId: string) => {
    for (let round = 0; round < 5; round++)
      await game.guess({ dayId, round, x: 10, y: 10 }, 'carol');
    return (await game.result(dayId, 'carol')).streak;
  };
  assert.equal(await play('2026-12-01'), 1);
  assert.equal(await play('2026-12-02'), 2);
  assert.equal(await play('2026-12-04'), 1);
});

void test('live source: filters unusable posts, redacts, falls back to fake when empty', async () => {
  const base = {
    id: 't3_a',
    permalink: '/r/x',
    nsfw: false,
    spoiler: false,
    stickied: false,
    removed: false,
  };
  assert.equal(isUsable({ ...base, title: 'too short title' }), false);
  assert.equal(
    isUsable({ ...base, title: 'this one has enough words in it', nsfw: true }),
    false,
  );
  assert.equal(
    toClue(
      { ...base, title: 'AITA for baking bread at 3am every night' },
      'Breadit',
    ).title,
    '… for baking bread at 3am every night',
  );

  const failing = liveSource(async () => {
    throw new Error('api down');
  });
  const game = createGame(memoryStore(), sourcesFor('live', failing));
  const d = await game.ensureDay(DAY);
  assert.equal(d.mode, 'fake');
  assert.ok(d.clues.every((c) => findSub(c.sub)));
});
