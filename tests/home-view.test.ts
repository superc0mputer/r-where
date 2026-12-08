import assert from 'node:assert/strict';
import test from 'node:test';
import { landBox } from '../src/shared/atlas';
import {
  HOME_MAX_ZOOM,
  SETTLE_ZOOM,
  WHOLE_MAP,
  homeView,
} from '../src/shared/camera';
import { MAP_H, MAP_W } from '../src/shared/constants';

const land = landBox();
const centre = (c: { x: number; y: number; k: number }) => ({
  x: c.x + MAP_W / c.k / 2,
  y: c.y + MAP_H / c.k / 2,
});

void test('home view: wide frames see the whole map', () => {
  assert.deepEqual(homeView(16 / 9, land), WHOLE_MAP);
  assert.deepEqual(homeView(MAP_W / MAP_H, land), WHOLE_MAP);
  assert.deepEqual(homeView(1, land), WHOLE_MAP); // a square pane or tablet
  assert.deepEqual(homeView(0, land), WHOLE_MAP);
});

void test('home view: a tall phone opens zoomed in, centred on the land', () => {
  const c = homeView(0.6, land);
  assert.ok(c.k >= SETTLE_ZOOM && c.k <= HOME_MAX_ZOOM, `k=${c.k}`);
  const m = centre(c);
  assert.ok(Math.abs(m.x - (land.x0 + land.x1) / 2) < 1);
  assert.ok(Math.abs(m.y - (land.y0 + land.y1) / 2) < 1);
  // The land's height fills most of what the frame shows.
  const shownH = MAP_W / c.k / 0.6;
  assert.ok((land.y1 - land.y0) / shownH > 0.6);
});

void test('home view: a very tall frame stops at the zoom cap', () => {
  assert.equal(homeView(0.2, land).k, HOME_MAX_ZOOM);
});
