import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ATLAS, landBox } from '../src/shared/atlas';
import { splashScene } from '../src/shared/splash';

void test('splash: frames the land, lands on the biggest community after two other continents', () => {
  const { view, pin, hops } = splashScene();
  const box = landBox();
  assert.ok(view.x <= box.x0 && view.y <= box.y0);
  assert.ok(view.x + view.w >= box.x1 && view.y + view.h >= box.y1);
  const top = ATLAS.subs.reduce((a, b) => (b.members > a.members ? b : a));
  assert.equal(pin.sub, top.sub);
  assert.equal(hops.length, 2);
  const regionAt = (p: { x: number; y: number }) =>
    ATLAS.subs.find((s) => Math.round(s.x) === p.x && Math.round(s.y) === p.y)?.region;
  const regions = new Set([top.region, ...hops.map(regionAt)]);
  assert.equal(regions.size, 3, 'pin and hops on three different continents');
});
