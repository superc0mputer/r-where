import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { simplifyRing, compactPath } from '../src/shared/outline';
import { splashModule } from '../scripts/build-splash-map';

const file = new URL('../src/client/splash-map.ts', import.meta.url);

void test('splash map: the generated file matches the atlas (run npm run splash-map)', () => {
  assert.equal(readFileSync(file, 'utf8'), splashModule());
});

void test('splash map: stays tiny for the inline post', () => {
  const bytes = readFileSync(file).length;
  assert.ok(bytes < 30_000, `${bytes} bytes`);
});

void test('outline: simplifyRing drops near-straight points, keeps corners', () => {
  // A square with extra points along its edges.
  const ring = [
    { x: 0, y: 0 },
    { x: 5, y: 0.2 },
    { x: 10, y: 0 },
    { x: 10, y: 5 },
    { x: 10, y: 10 },
    { x: 5, y: 10.1 },
    { x: 0, y: 10 },
    { x: 0.1, y: 5 },
  ];
  const out = simplifyRing(ring, 1);
  assert.equal(out.length, 4);
  for (const corner of [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
    { x: 0, y: 10 },
  ])
    assert.ok(out.some((p) => p.x === corner.x && p.y === corner.y));
  const tri = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
  ];
  assert.deepEqual(simplifyRing(tri, 100), tri);
});

void test('outline: compactPath rounds, goes relative, drops repeats', () => {
  const d = compactPath([
    [
      { x: 0.4, y: 0.4 },
      { x: 10.2, y: 0 },
      { x: 10.4, y: 0.1 },
      { x: 3, y: -4.6 },
    ],
  ]);
  assert.equal(d, 'M0 0l10 0-7-5z');
  // A speck that rounds to one point is dropped, the next ring still draws.
  const two = compactPath([
    [
      { x: 5.1, y: 5.2 },
      { x: 5.3, y: 4.9 },
      { x: 4.8, y: 5.1 },
    ],
    [
      { x: 0, y: 0 },
      { x: 4, y: 0 },
      { x: 0, y: 3 },
    ],
  ]);
  assert.equal(two, 'M0 0l4 0-4 3z');
});
