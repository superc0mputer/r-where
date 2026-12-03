import type { Point } from './api';
import { MAP_H, MAP_W } from './constants';

/**
 * The hex lattice the atlas is drawn on. Countries are sets of cells; borders
 * are cell edges with jittered corners, so neighbours share exactly the same
 * line and every shape looks hand-drawn rather than hexagonal.
 *
 * Pointy-top hexes in "odd-r" offset layout. Corners live on an integer
 * lattice (x in half-widths, y in quarter-heights), so a corner shared by
 * three cells gets the same key, and therefore the same jitter, from each.
 */
export const HEX_R = 6;
const HALF_W = (Math.sqrt(3) * HEX_R) / 2;
const QUARTER_H = HEX_R / 2;
export const COLS = Math.ceil(MAP_W / (2 * HALF_W)) + 1;
export const ROWS = Math.ceil(MAP_H / (3 * QUARTER_H)) + 1;
export const CELL_COUNT = COLS * ROWS;
/** Area of one cell in map units². */
export const CELL_AREA = 6 * HALF_W * QUARTER_H;

/** Corner offsets, clockwise on screen from the top corner. */
const CORNERS: ReadonlyArray<readonly [number, number]> = [
  [0, -2],
  [1, -1],
  [1, 1],
  [0, 2],
  [-1, 1],
  [-1, -1],
];

const colOf = (i: number) => i % COLS;
const rowOf = (i: number) => Math.floor(i / COLS);

/** Integer lattice coordinates of a cell centre. */
const latticeCentre = (i: number): [number, number] => {
  const r = rowOf(i);
  return [2 * colOf(i) + (r & 1), 3 * r];
};

export const cellCentre = (i: number): Point => {
  const [X, Y] = latticeCentre(i);
  return { x: X * HALF_W, y: Y * QUARTER_H };
};

export const neighbours = (i: number): number[] => {
  const c = colOf(i);
  const r = rowOf(i);
  const odd = r & 1;
  const steps: Array<[number, number]> = odd
    ? [
        [0, -1],
        [1, -1],
        [1, 0],
        [1, 1],
        [0, 1],
        [-1, 0],
      ]
    : [
        [-1, -1],
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 1],
        [-1, 0],
      ];
  const out: number[] = [];
  for (const [dc, dr] of steps) {
    const nc = c + dc;
    const nr = r + dr;
    if (nc >= 0 && nc < COLS && nr >= 0 && nr < ROWS) out.push(nr * COLS + nc);
  }
  return out;
};

/** Cell whose centre is nearest to p (clamped to the grid). */
export const cellAt = (p: Point): number => {
  const r0 = Math.round(p.y / (3 * QUARTER_H));
  let best = 0;
  let bestD = Infinity;
  for (let r = r0 - 1; r <= r0 + 1; r++) {
    if (r < 0 || r >= ROWS) continue;
    const c0 = Math.round((p.x / HALF_W - (r & 1)) / 2);
    for (let c = c0 - 1; c <= c0 + 1; c++) {
      if (c < 0 || c >= COLS) continue;
      const i = r * COLS + c;
      const q = cellCentre(i);
      const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
  }
  return best;
};

/** Deterministic hash of two integers to [-1, 1). */
const hash2 = (a: number, b: number): number => {
  let h = Math.imul(a, 0x27d4eb2d) ^ Math.imul(b + 0x165667b1, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return ((h >>> 0) / 0x100000000) * 2 - 1;
};

const JITTER = 0.3 * HEX_R;
const BULGE = 0.22 * HEX_R;

const corner = (X: number, Y: number): Point => ({
  x: X * HALF_W + hash2(X, Y) * JITTER,
  y: Y * QUARTER_H + hash2(Y + 7919, X - 104729) * JITTER,
});

/** A point near the middle of an edge, pushed sideways by the same amount for both cells. */
const edgeMid = (aX: number, aY: number, bX: number, bY: number): Point => {
  // Order the ends first so both cells sharing the edge get the same point.
  const [lX, lY, hX, hY] =
    aX < bX || (aX === bX && aY < bY) ? [aX, aY, bX, bY] : [bX, bY, aX, aY];
  const p = corner(lX, lY);
  const q = corner(hX, hY);
  const k = hash2(lX + hX * 3, lY + hY * 5) * BULGE;
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const len = Math.hypot(dx, dy) || 1;
  return {
    x: (p.x + q.x) / 2 - (dy / len) * k,
    y: (p.y + q.y) / 2 + (dx / len) * k,
  };
};

const key = (X: number, Y: number) => X * 100003 + Y;

/**
 * Outline of a set of cells as closed rings of points. Inner rings (holes,
 * enclaves) come out with the opposite winding; draw with evenodd.
 */
export const ringsOf = (cells: Iterable<number>): Point[][] => {
  const inSet = new Set(cells);
  // Directed boundary edges, keyed by start corner. Hex corners have degree
  // three, so a start corner has at most one outgoing boundary edge.
  const next = new Map<number, [number, number, number, number]>();
  for (const i of inSet) {
    const [cx, cy] = latticeCentre(i);
    for (let e = 0; e < 6; e++) {
      const a = CORNERS[e];
      const b = CORNERS[(e + 1) % 6];
      if (!a || !b) continue;
      const aX = cx + a[0];
      const aY = cy + a[1];
      const bX = cx + b[0];
      const bY = cy + b[1];
      // The edge is inside the set if the cell across it is in the set.
      const across = acrossEdge(i, e);
      if (across !== null && inSet.has(across)) continue;
      next.set(key(aX, aY), [aX, aY, bX, bY]);
    }
  }
  const rings: Point[][] = [];
  while (next.size > 0) {
    const first = next.keys().next().value;
    if (first === undefined) break;
    const ring: Point[] = [];
    let k: number | undefined = first;
    while (k !== undefined) {
      const edge = next.get(k);
      if (!edge) break;
      next.delete(k);
      const [aX, aY, bX, bY] = edge;
      ring.push(corner(aX, aY), edgeMid(aX, aY, bX, bY));
      k = key(bX, bY);
      if (k === first) break;
    }
    rings.push(ring);
  }
  return rings;
};

/** The neighbour across edge e (corner e to corner e+1), or null at the map edge. */
const acrossEdge = (i: number, e: number): number | null => {
  const c = colOf(i);
  const r = rowOf(i);
  const odd = r & 1;
  // Edge order: upper-right, right, lower-right, lower-left, left, upper-left.
  const steps: Array<[number, number]> = odd
    ? [
        [1, -1],
        [1, 0],
        [1, 1],
        [0, 1],
        [-1, 0],
        [0, -1],
      ]
    : [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 1],
        [-1, 0],
        [-1, -1],
      ];
  const s = steps[e];
  if (!s) return null;
  const nc = c + s[0];
  const nr = r + s[1];
  return nc >= 0 && nc < COLS && nr >= 0 && nr < ROWS ? nr * COLS + nc : null;
};

/** Even-odd point-in-polygon over all rings. */
export const insideRings = (p: Point, rings: Point[][]): boolean => {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i];
      const b = ring[j];
      if (!a || !b) continue;
      if (
        a.y > p.y !== b.y > p.y &&
        p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x
      )
        inside = !inside;
    }
  }
  return inside;
};

/** SVG path data for rings, one decimal. */
export const pathOf = (rings: Point[][]): string =>
  rings
    .map(
      (ring) =>
        'M' +
        ring.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L') +
        'Z',
    )
    .join('');

/** Run-length encode cell owners ("count:owner,"), -1 for sea. */
export const encodeOwners = (owners: ArrayLike<number>): string => {
  const parts: string[] = [];
  let i = 0;
  while (i < owners.length) {
    const v = owners[i] ?? -1;
    let n = 1;
    while (i + n < owners.length && owners[i + n] === v) n++;
    parts.push(n === 1 ? `${v}` : `${n}:${v}`);
    i += n;
  }
  return parts.join(',');
};

export const decodeOwners = (s: string): Int16Array => {
  const out = new Int16Array(CELL_COUNT).fill(-1);
  let i = 0;
  for (const part of s.split(',')) {
    const [a, b] = part.split(':');
    const n = b === undefined ? 1 : Number(a);
    const v = Number(b ?? a);
    out.fill(v, i, i + n);
    i += n;
  }
  if (i !== CELL_COUNT)
    throw new Error(`atlas grid has ${i} cells, expected ${CELL_COUNT}`);
  return out;
};
