import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ATLAS, atlasShapes, countryAt, findSub } from '../src/shared/atlas';
import {
  CELL_COUNT,
  decodeOwners,
  insideRings,
  neighbours,
} from '../src/shared/hexgrid';
import {
  MIN_LABEL_PX,
  continentLabel,
  labelHalfWidth,
  continentOpacity,
  countryLabelSize,
  labelWidth,
  showsContinentNames,
  placeLabels,
  shrinkApart,
} from '../src/shared/labels';
import { MAX_ROUND_SCORE } from '../src/shared/constants';
import { scorePin, subUnder } from '../src/shared/scoring';
import { SOURCE, buildAtlas, linkStats } from '../scripts/build-atlas';

const committed = JSON.parse(
  readFileSync(new URL('../src/shared/atlas.json', import.meta.url), 'utf8'),
);
const owners = decodeOwners(committed.cells);
const cellsOf = (sub: string) => {
  const i = ATLAS.subs.findIndex((s) => s.sub === sub);
  let n = 0;
  for (let c = 0; c < CELL_COUNT; c++) if (owners[c] === i) n++;
  return n;
};

void test('atlas.json is exactly what make atlas builds from the source', () => {
  assert.deepEqual(buildAtlas(SOURCE), committed);
});

void test('every sub is a country, and its label point lies inside it', () => {
  assert.equal(ATLAS.subs.length, SOURCE.subs.length);
  for (const s of ATLAS.subs) {
    assert.ok(cellsOf(s.sub) >= 6, `${s.sub} is too small`);
    assert.equal(countryAt(s)?.sub, s.sub, s.sub);
  }
});

void test('bigger subs are bigger countries within a continent', () => {
  for (const a of ATLAS.subs)
    for (const b of ATLAS.subs) {
      if (a.region !== b.region) continue;
      if (a.members >= 2 * b.members)
        assert.ok(cellsOf(a.sub) >= cellsOf(b.sub), `${a.sub} >= ${b.sub}`);
      if (a.members >= 3 * b.members)
        assert.ok(cellsOf(a.sub) > cellsOf(b.sub), `${a.sub} > ${b.sub}`);
    }
});

void test('most hand-picked neighbours share a border', () => {
  const { ok, total } = linkStats(SOURCE, owners);
  assert.ok(ok / total >= 0.85, `${ok}/${total}`);
});

void test('continents are separated by sea; neighbours never share a shade', () => {
  const region = (c: number) => ATLAS.subs[owners[c] ?? -1]?.region;
  for (let c = 0; c < CELL_COUNT; c++) {
    const o = owners[c] ?? -1;
    if (o < 0) continue;
    for (const n of neighbours(c)) {
      const p = owners[n] ?? -1;
      if (p < 0 || p === o) continue;
      assert.equal(region(n), region(c), 'continents touch');
      assert.notEqual(ATLAS.subs[p]?.shade, ATLAS.subs[o]?.shade);
    }
  }
});

void test('a pin anywhere inside the true country scores full points', () => {
  const truth = findSub('AskReddit');
  assert.ok(truth);
  const box = atlasShapes().countries.get('AskReddit')?.box;
  assert.ok(box);
  // Walk across the box: every point inside the country is a full score.
  let inside = 0;
  for (let x: number = box.x0; x <= box.x1; x += 3)
    for (let y: number = box.y0; y <= box.y1; y += 3)
      if (countryAt({ x, y })?.sub === 'AskReddit') {
        inside++;
        assert.equal(scorePin({ x, y }, truth), MAX_ROUND_SCORE);
      }
  assert.ok(inside > 20);
  assert.ok(scorePin({ x: 5, y: 5 }, truth) < MAX_ROUND_SCORE);
});

void test('a pin at sea names the nearest country', () => {
  assert.equal(countryAt({ x: 2, y: 2 }), undefined);
  assert.ok(subUnder({ x: 2, y: 2 }).sub);
});

void test('labels: countries appear when zoomed in, continents fade out', () => {
  const box = { x0: 0, y0: 0, x1: 120, y1: 60 };
  assert.equal(countryLabelSize('r/personalfinance', box, 0.35, 1), null);
  const fs = countryLabelSize('r/personalfinance', box, 0.35, 4);
  assert.ok(fs && fs * 0.35 * 4 >= MIN_LABEL_PX);
  assert.equal(continentOpacity(1), 1);
  assert.equal(continentOpacity(3), 0);
  // Fade window (#52): full at 1.2x, half at 1.35x, gone at 1.5x.
  assert.equal(continentOpacity(1.2), 1);
  assert.ok(Math.abs(continentOpacity(1.35) - 0.5) < 1e-9);
  assert.equal(continentOpacity(1.5), 0);
  // One level of names at a time (#52): continents until they are gone, then countries.
  assert.equal(showsContinentNames(1), true);
  assert.equal(showsContinentNames(1.49), true);
  assert.equal(showsContinentNames(1.5), false);
  assert.equal(showsContinentNames(2), false);
  // A name may run up to 1.6x past its country's width, but never under 10 px.
  const narrow = { x0: 0, y0: 0, x1: 20, y1: 100 };
  const over = countryLabelSize('r/abc', narrow, 1, 1);
  assert.ok(over !== null);
  const w = labelWidth('r/abc', over);
  assert.ok(w > 20 && w <= 20 * 1.6 + 1e-9, `width ${w}`);
  // 17 wide fits 9.4 px: dropped at a 10 px floor, kept if the floor fell to 8.
  assert.equal(countryLabelSize('r/abc', { x0: 0, y0: 0, x1: 17, y1: 100 }, 1, 1), null);
  assert.equal(MIN_LABEL_PX, 10);
  // Wide land: one line at full size. Narrow land: two lines, never under 10 px.
  const at = (w: number) =>
    continentLabel(
      'Advice Crossroads',
      { x0: 0, y0: 0, x1: w, y1: 100 },
      0.35,
      1,
    );
  assert.deepEqual(at(2000).lines, ['Advice Crossroads']);
  assert.equal(Math.round(at(2000).size * 0.35), 15);
  assert.deepEqual(at(150).lines, ['Advice', 'Crossroads']);
  assert.equal(Math.round(at(20).size * 0.35), 10);
});

void test('labels: overlapping labels are dropped, first one wins', () => {
  const kept = placeLabels([
    { id: 'a', x: 0, y: 0, w: 10, h: 4 },
    { id: 'b', x: 5, y: 1, w: 10, h: 4 },
    { id: 'c', x: 30, y: 0, w: 10, h: 4 },
  ]);
  assert.deepEqual([...kept], ['a', 'c']);
});

void test('borders are shared: no point is in two countries, no land is in none', () => {
  const { countries, continents } = atlasShapes();
  let overlaps = 0;
  let gaps = 0;
  for (let x = 0.7; x < 1000; x += 2.3)
    for (let y = 0.4; y < 700; y += 2.3) {
      const p = { x, y };
      let n = 0;
      for (const shape of countries.values()) {
        const { x0, y0, x1, y1 } = shape.box;
        if (
          x >= x0 &&
          x <= x1 &&
          y >= y0 &&
          y <= y1 &&
          insideRings(p, shape.rings)
        )
          n++;
      }
      if (n > 1) overlaps++;
      if (
        n === 0 &&
        [...continents.values()].some((c) => insideRings(p, c.rings))
      )
        gaps++;
    }
  assert.equal(overlaps, 0, 'points inside two countries');
  assert.equal(gaps, 0, 'land points inside no country');
});

void test('a pin in a neighbouring country never scores full points', () => {
  for (const truth of ATLAS.subs)
    for (let dx = -20; dx <= 20; dx += 2)
      for (let dy = -20; dy <= 20; dy += 2) {
        const p = { x: truth.x + dx, y: truth.y + dy };
        const under = countryAt(p);
        if (under && under.sub !== truth.sub)
          assert.ok(
            scorePin(p, truth) < MAX_ROUND_SCORE,
            `${truth.sub} at ${dx},${dy}`,
          );
      }
});

void test('labels: at the whole map every continent name shows and none overlap (#52)', () => {
  const { continents } = atlasShapes();
  for (const ppu of [0.3, 0.35, 0.5, 0.9, 1.4]) {
    const sized = shrinkApart(
      ATLAS.regions.map((r) => {
        const box = continents.get(r.id);
        assert.ok(box, r.id);
        const { size, lines } = continentLabel(r.name, box.box, ppu, 1, r.x);
        return { x: r.x, y: r.y, size, lines };
      }),
      10 / ppu,
    );
    const boxes = sized.map((l, i) => ({
      id: String(i),
      x: l.x,
      y: l.y,
      w: labelHalfWidth(l.lines, l.size) * 2,
      h: l.size * 1.1 * l.lines.length,
    }));
    assert.equal(placeLabels(boxes).size, ATLAS.regions.length, `ppu ${ppu}`);
    assert.ok(sized.every((l) => l.size * ppu >= 9.99), `readable at ppu ${ppu}`);
  }
});
