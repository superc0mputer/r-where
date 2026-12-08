import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreFor, nearestSub, EXACT_RADIUS } from '../src/shared/scoring';
import { redact } from '../src/shared/redact';
import { pickPlaylist } from '../src/shared/playlist';
import { findSub } from '../src/shared/atlas';
import { previousDayId } from '../src/shared/day';
import { SAMPLE_CLUES } from '../src/shared/fixtures/sample-clues';
import { MAX_ROUND_SCORE, ROUNDS_PER_DAY } from '../src/shared/constants';
import {
  MAX_ZOOM,
  WHOLE_MAP,
  fitPoints,
  gestureStep,
  SETTLE_ZOOM,
  panBy,
  screenToMap,
  settleView,
  zoomAt,
} from '../src/shared/camera';

void test('score: exact hit is max, decays with distance, never negative', () => {
  assert.equal(scoreFor(0), MAX_ROUND_SCORE);
  assert.equal(scoreFor(EXACT_RADIUS - 1), MAX_ROUND_SCORE);
  assert.ok(scoreFor(100) > scoreFor(300));
  assert.ok(scoreFor(5000) >= 0);
});

void test('nearestSub finds the sub under the pin', () => {
  const s = findSub('Plumbing')!;
  assert.equal(nearestSub({ x: s.x + 1, y: s.y }).sub, 'Plumbing');
});

void test('redact hides sub names and acronyms', () => {
  assert.equal(
    redact('AITA for leaving r/AmItheAsshole?', 'AmItheAsshole'),
    '… for leaving …?',
  );
  assert.equal(redact('TIL bread rises', 'Breadit'), '… bread rises');
  assert.equal(redact('Breadit crumb help', 'Breadit'), '… crumb help');
  assert.equal(redact('The castle is done', 'lego'), 'The castle is done');
});

void test('playlist: deterministic, 5 rounds, unique subs, all on atlas', () => {
  const a = pickPlaylist(SAMPLE_CLUES, '2026-12-02');
  const b = pickPlaylist(SAMPLE_CLUES, '2026-12-02');
  assert.deepEqual(a, b);
  assert.equal(a.length, ROUNDS_PER_DAY);
  assert.equal(new Set(a.map((c) => c.sub)).size, ROUNDS_PER_DAY);
  assert.ok(a.every((c) => findSub(c.sub)));
  assert.notDeepEqual(pickPlaylist(SAMPLE_CLUES, '2026-12-03'), a);
});

void test('every sample clue sub is on the atlas', () => {
  for (const c of SAMPLE_CLUES) assert.ok(findSub(c.sub), c.sub);
});

void test('previousDayId crosses month boundaries', () => {
  assert.equal(previousDayId('2026-12-01'), '2026-11-30');
});

void test('camera: zoom keeps the anchor point fixed and the view centre on the map', () => {
  const z = zoomAt(WHOLE_MAP, { x: 500, y: 350 }, 2);
  assert.deepEqual(z, { k: 2, x: 250, y: 175 });
  assert.equal(zoomAt(WHOLE_MAP, { x: 0, y: 0 }, 100).k, MAX_ZOOM);
  const out = zoomAt(z, { x: 10, y: 10 }, 0.01);
  assert.equal(out.k, 1);
  assert.deepEqual(settleView(out), WHOLE_MAP);
  // A drag moves the map even at the whole-map view...
  assert.deepEqual(panBy(WHOLE_MAP, 50, 50), { k: 1, x: 50, y: 50 });
  // ...but the centre of the view never leaves the map.
  assert.deepEqual(panBy(z, 10_000, 10_000), { k: 2, x: 750, y: 525 });
  assert.deepEqual(panBy(z, -10_000, -10_000), { k: 2, x: -250, y: -175 });
});

void test('camera: settleView eases back to the whole map only near zoom 1', () => {
  assert.equal(settleView(WHOLE_MAP), null);
  assert.deepEqual(settleView({ k: 1, x: 120, y: -40 }), WHOLE_MAP);
  assert.deepEqual(
    settleView({ k: SETTLE_ZOOM - 0.01, x: 0, y: 0 }),
    WHOLE_MAP,
  );
  assert.equal(settleView({ k: SETTLE_ZOOM, x: 300, y: 200 }), null);
  assert.equal(settleView({ k: 3, x: 300, y: 200 }), null);
});

// A phone-shaped map box: 340 x 600 px, so the 1000 x 700 map is letterboxed.
const rect = { left: 10, top: 100, width: 340, height: 600 };
const close = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6;

void test('camera: screenToMap handles the letterbox', () => {
  // Centre of the box is the centre of the map at any zoom.
  const mid = { x: 10 + 170, y: 100 + 300 };
  assert.ok(close(screenToMap(WHOLE_MAP, rect, mid), { x: 500, y: 350 }));
  assert.ok(
    close(screenToMap({ k: 2, x: 0, y: 0 }, rect, mid), { x: 250, y: 175 }),
  );
});

void test('camera: gesture steps keep the touched map point under the finger', () => {
  const start = { k: 2, x: 200, y: 150 };
  const from = { x: 150, y: 380 };
  const to = { x: 190, y: 360 };
  const anchor = screenToMap(start, rect, from);
  for (const factor of [1, 1.5, 0.8]) {
    const next = gestureStep(start, rect, from, to, factor);
    assert.ok(close(screenToMap(next, rect, to), anchor), `factor ${factor}`);
  }
});

void test('camera: fitPoints shows both the pin and the truth', () => {
  const a = { x: 100, y: 100 };
  const b = { x: 300, y: 200 };
  const c = fitPoints(a, b);
  for (const p of [a, b]) {
    assert.ok(p.x >= c.x && p.x <= c.x + 1000 / c.k);
    assert.ok(p.y >= c.y && p.y <= c.y + 700 / c.k);
  }
  assert.ok(c.k > 1 && c.k <= 3);
  assert.deepEqual(fitPoints({ x: 0, y: 0 }, { x: 1000, y: 700 }), WHOLE_MAP);
});

void test('next map countdown: time to 00:00 UTC as h:mm:ss', async () => {
  const { countdown, msToNextDay } = await import('../src/shared/day');
  assert.equal(msToNextDay(new Date('2026-12-08T20:18:53Z')), (3 * 3600 + 41 * 60 + 7) * 1000);
  assert.equal(msToNextDay(new Date('2026-12-31T23:59:59Z')), 1000);
  assert.equal(countdown((3 * 3600 + 41 * 60 + 7) * 1000 + 500), '3:41:07');
  assert.equal(countdown(0), '0:00:00');
  assert.equal(countdown(-5), '0:00:00');
});

void test('result headline follows the share of the day\'s points', async () => {
  const { headlineFor } = await import('../src/shared/result');
  assert.equal(headlineFor(21000, 25000), 'Spot on today!');
  assert.equal(headlineFor(16000, 25000), 'Sharp mapping!');
  assert.equal(headlineFor(10000, 25000), 'Nicely pinned!');
  assert.equal(headlineFor(2000, 25000), 'Tough map today!');
});

void test('resetDay wipes the day and its plays, then builds it again; other days stay', async () => {
  const { createGame } = await import('../src/server/game');
  const { memoryStore } = await import('../src/server/store/memory');
  const { sourcesFor } = await import('../src/server/sources');
  const store = memoryStore();
  const game = createGame(store, sourcesFor('fake'));
  const today = '2026-12-08';
  const yesterday = '2026-12-07';
  const s = { x: 500, y: 350 };
  for (const day of [yesterday, today]) {
    await game.ensureDay(day);
    for (let round = 0; round < 5; round++)
      await game.guess({ dayId: day, round, ...s }, 'gina');
  }
  await game.claimComment(today, 'gina');
  const fresh = await game.resetDay(today);
  assert.equal(fresh.dayId, today);
  assert.deepEqual((await game.day(today, 'gina')).me.results, []);
  assert.equal(await store.zCard(`board:${today}`), 0);
  assert.equal(Object.keys(await store.hGetAll(`crowd:${today}:0`)).length, 0);
  assert.equal(await game.claimComment(today, 'gina'), true);
  assert.equal((await game.day(yesterday, 'gina')).me.results.length, 5);
  // Can play today again from round 0.
  await game.guess({ dayId: today, round: 0, ...s }, 'gina');
});
