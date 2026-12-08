import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ATLAS, atlasShapes, landBox } from '../src/shared/atlas';
import { MAP_W } from '../src/shared/constants';
import { placeContinentNames } from '../src/shared/labels';
import type { Box } from '../src/shared/labels';
import { markBoxes, NAMES_MIN_PPU, splashScene } from '../src/shared/splash';

void test('splash: frames the land, lands on the biggest continent after two other continents', () => {
  const { view, pin, hops } = splashScene();
  const box = landBox();
  assert.ok(view.x <= box.x0 && view.y <= box.y0);
  assert.ok(view.x + view.w >= box.x1 && view.y + view.h >= box.y1);
  const biggest = ATLAS.subs.reduce((a, b) => (b.members > a.members ? b : a));
  const top = ATLAS.subs.find((s) => s.sub === pin.sub);
  assert.equal(top?.region, biggest.region, 'pin on the biggest continent');
  assert.equal(hops.length, 2);
  const regionAt = (p: { x: number; y: number }) =>
    ATLAS.subs.find((s) => Math.round(s.x) === p.x && Math.round(s.y) === p.y)
      ?.region;
  const regions = new Set([biggest.region, ...hops.map(regionAt)]);
  assert.equal(regions.size, 3, 'pin and hops on three different continents');
});

void test('splash: the landed pin and its badge cover no continent name at any feed scale', () => {
  const { pin } = splashScene();
  const shapes = atlasShapes().continents;
  const continents = ATLAS.regions.map((r) => ({
    r,
    box: shapes.get(r.id)?.box ?? { x0: r.x, y0: r.y, x1: r.x, y1: r.y },
  }));
  const gapPx = (a: Box, b: Box, ppu: number) =>
    Math.max(b.x0 - a.x1, a.x0 - b.x1, b.y0 - a.y1, a.y0 - b.y1) * ppu;
  // From the smallest scale that shows names to a wide desktop card.
  for (let ppu = NAMES_MIN_PPU; ppu <= 1.6; ppu += 0.01) {
    const names = placeContinentNames(continents, ppu, 1, MAP_W);
    for (const mark of markBoxes(pin, ppu))
      for (const n of names)
        assert.ok(
          gapPx(mark, n.box, ppu) >= 1,
          `${n.r.name} under the pin at ${ppu.toFixed(2)} px per unit`,
        );
  }
});
