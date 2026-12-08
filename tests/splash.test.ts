import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ATLAS, landBox } from '../src/shared/atlas';
import { splashScene } from '../src/shared/splash';

void test('splash: frames the land, lands above the biggest continent name after two other continents', () => {
  const { view, pin, hops } = splashScene();
  const box = landBox();
  assert.ok(view.x <= box.x0 && view.y <= box.y0);
  assert.ok(view.x + view.w >= box.x1 && view.y + view.h >= box.y1);
  const biggest = ATLAS.subs.reduce((a, b) => (b.members > a.members ? b : a));
  const top = ATLAS.subs.find((s) => s.sub === pin.sub);
  assert.ok(top);
  assert.equal(top.region, biggest.region, 'pin on the biggest continent');
  const name = ATLAS.regions.find((r) => r.id === top.region);
  assert.ok(name && pin.y < name.y, "pin above its continent's name");
  assert.equal(hops.length, 2);
  const regionAt = (p: { x: number; y: number }) =>
    ATLAS.subs.find((s) => Math.round(s.x) === p.x && Math.round(s.y) === p.y)
      ?.region;
  const regions = new Set([top.region, ...hops.map(regionAt)]);
  assert.equal(regions.size, 3, 'pin and hops on three different continents');
});
