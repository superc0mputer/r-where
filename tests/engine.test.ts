import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreFor, nearestSub, EXACT_RADIUS } from '../src/shared/scoring';
import { redact } from '../src/shared/redact';
import { pickPlaylist } from '../src/shared/playlist';
import { findSub } from '../src/shared/atlas';
import { previousDayId } from '../src/shared/day';
import { SAMPLE_CLUES } from '../src/shared/fixtures/sample-clues';
import { MAX_ROUND_SCORE, ROUNDS_PER_DAY } from '../src/shared/constants';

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

void test('first player: the crowd count includes your own pin', async () => {
  const { isFirstPlayer } = await import('../src/shared/crowd');
  assert.equal(isFirstPlayer(1), true);
  assert.equal(isFirstPlayer(0), true);
  assert.equal(isFirstPlayer(2), false);
});

void test('first-pin hint shows only on the first round until the first pin', async () => {
  const { showFirstPinHint } = await import('../src/shared/onboarding');
  assert.equal(showFirstPinHint(0, 0, false), true);
  assert.equal(showFirstPinHint(0, 0, true), false);
  assert.equal(showFirstPinHint(1, 1, false), false);
  // Came back after playing round 1 on another device: no hint.
  assert.equal(showFirstPinHint(2, 2, false), false);
});

void test('camera: zoom keeps the anchor point fixed and stays inside the map', async () => {
  const cam = await import('../src/shared/camera');
  const z = cam.zoomAt(cam.WHOLE_MAP, { x: 500, y: 350 }, 2);
  assert.equal(z.k, 2);
  assert.deepEqual({ x: z.x, y: z.y }, { x: 250, y: 175 });
  // Anchor stays under the same relative screen spot.
  const rel = (c: { x: number; y: number; k: number }, px: number) =>
    (px - c.x) * c.k;
  assert.equal(rel(z, 500), rel(cam.WHOLE_MAP, 500));
  assert.equal(cam.zoomAt(cam.WHOLE_MAP, { x: 0, y: 0 }, 100).k, cam.MAX_ZOOM);
  assert.deepEqual(cam.zoomAt(z, { x: 10, y: 10 }, 0.01), cam.WHOLE_MAP);
  assert.deepEqual(cam.panBy(cam.WHOLE_MAP, 50, 50), cam.WHOLE_MAP);
  const edge = cam.panBy(z, 10_000, 10_000);
  assert.deepEqual(edge, { k: 2, x: 500, y: 350 });
  assert.equal(cam.showSubLabels(cam.WHOLE_MAP), false);
  assert.equal(cam.showSubLabels(z), true);
});
