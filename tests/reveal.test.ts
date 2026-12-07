import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  WHOLE_MAP,
  centreOf,
  clampCamera,
  easeInOut,
  fitPoints,
  MAX_ZOOM,
  MIN_ZOOM,
  flyStep,
  REVEAL_MIN_ZOOM,
  revealView,
} from '../src/shared/camera';
import {
  CROWD_DELAY_MS,
  FLY_MAX_MS,
  FLY_MIN_MS,
  REVEAL_END,
  REVEAL_START,
  TRUTH_IN_MS,
  flightMs,
  revealFrame,
  revealTotalMs,
} from '../src/shared/reveal';
import { MAP_H, MAP_W } from '../src/shared/constants';

const near = (a: number, b: number, eps = 1e-6) =>
  assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);

void test('easeInOut runs 0 to 1, monotonic, clamped', () => {
  assert.equal(easeInOut(0), 0);
  assert.equal(easeInOut(1), 1);
  near(easeInOut(0.5), 0.5);
  assert.equal(easeInOut(-1), 0);
  assert.equal(easeInOut(2), 1);
  let prev = 0;
  for (let i = 1; i <= 20; i++) {
    const v = easeInOut(i / 20);
    assert.ok(v >= prev);
    prev = v;
  }
});

void test('flyStep starts at the start camera and ends at the target', () => {
  const a = clampCamera({ x: 600, y: 400, k: 4 });
  const b = fitPoints({ x: 100, y: 100 }, { x: 160, y: 140 });
  for (const [t, want] of [
    [0, a],
    [1, b],
  ] as const) {
    const c = flyStep(a, b, t);
    near(c.k, want.k);
    near(c.x, want.x);
    near(c.y, want.y);
  }
});

void test('flyStep zooms out mid-flight on a long trip, not on a short one', () => {
  const a = clampCamera({ x: 0, y: 0, k: 3 });
  const far = clampCamera({ x: 660, y: 460, k: 3 });
  assert.ok(flyStep(a, far, 0.5).k < 2);
  const close = clampCamera({ x: 20, y: 10, k: 3 });
  near(flyStep(a, close, 0.5).k, 3);
});

void test('flyStep from the whole map moves the centre toward the target', () => {
  const b = fitPoints({ x: 800, y: 500 }, { x: 850, y: 560 });
  const mid = centreOf(flyStep(WHOLE_MAP, b, 0.5));
  const start = centreOf(WHOLE_MAP);
  const end = centreOf(b);
  assert.ok(
    Math.hypot(end.x - mid.x, end.y - mid.y) <
      Math.hypot(end.x - start.x, end.y - start.y),
  );
});

void test('flightMs grows with distance and stays within bounds', () => {
  const short = flightMs(WHOLE_MAP, WHOLE_MAP);
  const long = flightMs(
    clampCamera({ x: 0, y: 0, k: 3 }),
    clampCamera({ x: 660, y: 460, k: 3 }),
  );
  assert.ok(short >= FLY_MIN_MS && long <= FLY_MAX_MS && long > short);
});

void test('reveal order: fly, then the truth, then the crowd', () => {
  const fly = 1000;
  assert.deepEqual(revealFrame(0, fly, false), REVEAL_START);
  const mid = revealFrame(fly / 2, fly, false);
  assert.ok(mid.fly > 0 && mid.fly < 1);
  assert.equal(mid.truth, 0);
  assert.equal(mid.crowd, 0);
  const landed = revealFrame(fly + TRUTH_IN_MS, fly, false);
  assert.equal(landed.fly, 1);
  assert.equal(landed.truth, 1);
  assert.equal(landed.crowd, 0);
  const fading = revealFrame(
    fly + TRUTH_IN_MS + CROWD_DELAY_MS + 100,
    fly,
    false,
  );
  assert.ok(fading.crowd > 0 && fading.crowd < 1);
  assert.equal(fading.done, false);
  assert.deepEqual(revealFrame(revealTotalMs(fly), fly, false), REVEAL_END);
});

void test('reduced motion jumps straight to the end state', () => {
  assert.deepEqual(revealFrame(0, 1000, true), REVEAL_END);
});

void test('revealView frames pin and truth when close, else zooms in on the truth', () => {
  const inView = (
    c: { x: number; y: number; k: number },
    p: { x: number; y: number },
  ) =>
    p.x >= c.x &&
    p.x <= c.x + MAP_W / c.k &&
    p.y >= c.y &&
    p.y <= c.y + MAP_H / c.k;
  const truth = { x: 520, y: 330 };
  const close = { x: 545, y: 345 };
  assert.deepEqual(revealView(close, truth), fitPoints(close, truth));
  const far = revealView({ x: 100, y: 120 }, truth);
  assert.equal(far.k, REVEAL_MIN_ZOOM);
  near(centreOf(far).x, truth.x);
  near(centreOf(far).y, truth.y);
  // Near an edge the view is clamped, so not centred, but the truth stays in view.
  for (const t of [
    { x: 840, y: 405 },
    { x: 10, y: 10 },
    { x: 995, y: 690 },
  ])
    assert.ok(inView(revealView({ x: 500, y: 350 }, t), t));
});

void test('flyStep with no trip changes nothing and never leaves the zoom range', () => {
  const a = clampCamera({ x: 300, y: 200, k: 2.5 });
  for (const t of [0, 0.3, 0.5, 1]) assert.deepEqual(flyStep(a, a, t), a);
  const pairs = [
    [WHOLE_MAP, clampCamera({ x: 900, y: 600, k: MAX_ZOOM })],
    [
      clampCamera({ x: 0, y: 0, k: MAX_ZOOM }),
      clampCamera({ x: 900, y: 600, k: MAX_ZOOM }),
    ],
  ] as const;
  for (const [from, to] of pairs)
    for (let i = 0; i <= 20; i++) {
      const c = flyStep(from, to, i / 20);
      assert.ok(Number.isFinite(c.k) && c.k >= MIN_ZOOM && c.k <= MAX_ZOOM);
      assert.ok(Number.isFinite(c.x) && Number.isFinite(c.y));
    }
});

void test('revealView centres an edge truth now that the view may show sea past the map', () => {
  const edge = revealView({ x: 100, y: 100 }, { x: 990, y: 690 });
  assert.equal(edge.k, REVEAL_MIN_ZOOM);
  near(centreOf(edge).x, 990);
  near(centreOf(edge).y, 690);
});
