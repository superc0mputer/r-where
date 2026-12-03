/**
 * Builds src/shared/atlas.json from scripts/atlas-source.json (ADR 0005).
 * `make atlas`. Deterministic: same source, same file.
 *
 * 1. Each sub gets a target area: cells ∝ sqrt(members), so big subs are big
 *    countries but small ones stay tappable.
 * 2. Continents (regions) grow from their hand-placed centres over the hex
 *    grid, shaped by noise, never closer than two cells to another continent.
 * 3. Inside each continent, country seeds are laid out by a small force
 *    layout that pulls `near` subs together, then countries grow from their
 *    seeds to their target sizes, so related subs share borders.
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import source from './atlas-source.json';
import type { Point } from '../src/shared/api';
import { MAP_H, MAP_W } from '../src/shared/constants';
import {
  CELL_AREA,
  CELL_COUNT,
  cellAt,
  cellCentre,
  encodeOwners,
  neighbours,
} from '../src/shared/hexgrid';
import { hashString, mulberry32 } from '../src/shared/rng';

export type SourceRegion = {
  id: string;
  name: string;
  x: number;
  y: number;
  stretch: number;
  angle: number;
};
export type SourceSub = {
  sub: string;
  region: string;
  members: number;
  near: string[];
};
export type AtlasSource = {
  version: string;
  note: string;
  regions: SourceRegion[];
  subs: SourceSub[];
};

export type BuiltAtlas = {
  version: string;
  note: string;
  regions: Array<{ id: string; name: string; x: number; y: number }>;
  subs: Array<{
    sub: string;
    region: string;
    members: number;
    x: number;
    y: number;
    shade: number;
  }>;
  cells: string;
};

/** Share of the map that is land. */
const LAND = 0.46;
/** Smallest country, in cells. */
const MIN_CELLS = 6;
/** Land never comes closer than this to the map edge. */
const EDGE = 14;

/** Min-heap keyed by number. */
class Heap {
  private k: number[] = [];
  private v: number[] = [];
  get size() {
    return this.k.length;
  }
  push(key: number, val: number) {
    this.k.push(key);
    this.v.push(val);
    let i = this.k.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if ((this.k[p] ?? 0) <= key) break;
      this.swap(i, p);
      i = p;
    }
  }
  pop(): number | undefined {
    if (this.k.length === 0) return undefined;
    const top = this.v[0];
    const lk = this.k.pop() ?? 0;
    const lv = this.v.pop() ?? 0;
    if (this.k.length > 0) {
      this.k[0] = lk;
      this.v[0] = lv;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < this.k.length && (this.k[l] ?? 0) < (this.k[m] ?? 0)) m = l;
        if (r < this.k.length && (this.k[r] ?? 0) < (this.k[m] ?? 0)) m = r;
        if (m === i) break;
        this.swap(i, m);
        i = m;
      }
    }
    return top;
  }
  private swap(a: number, b: number) {
    const tk = this.k[a] ?? 0;
    this.k[a] = this.k[b] ?? 0;
    this.k[b] = tk;
    const tv = this.v[a] ?? 0;
    this.v[a] = this.v[b] ?? 0;
    this.v[b] = tv;
  }
}

/** Smooth value noise in [0, 1], two octaves. */
const makeNoise = (seed: number) => {
  const rand = mulberry32(seed);
  const N = 64;
  const table = Array.from({ length: N * N }, () => rand());
  const at = (x: number, y: number) =>
    table[(((y % N) + N) % N) * N + (((x % N) + N) % N)] ?? 0;
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const octave = (x: number, y: number) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = smooth(x - x0);
    const fy = smooth(y - y0);
    const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * fx;
    const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * fx;
    return a + (b - a) * fy;
  };
  return (p: Point) =>
    (octave(p.x / 90, p.y / 90) * 2 + octave(p.x / 35 + 17, p.y / 35 + 31)) / 3;
};

/** Split `total` into integers proportional to weights (largest remainder). */
const apportion = (weights: number[], total: number, min = 0): number[] => {
  const sum = weights.reduce((a, b) => a + b, 0);
  const free = total - min * weights.length;
  const raw = weights.map((w) => (w / sum) * free);
  const out = raw.map((r) => min + Math.floor(r));
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = raw
    .map((r, i): [number, number] => [r - Math.floor(r), i])
    .sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (const [, i] of order) {
    if (left <= 0) break;
    out[i] = (out[i] ?? 0) + 1;
    left--;
  }
  return out;
};

const ring2 = (i: number): number[] => {
  const s = new Set<number>();
  for (const n of neighbours(i)) {
    s.add(n);
    for (const m of neighbours(n)) s.add(m);
  }
  s.delete(i);
  return [...s];
};

/** The six neighbours in ring order (clockwise from upper-left), -1 off the map. */
const ring6 = (i: number): number[] => {
  const n = neighbours(i);
  if (n.length === 6) return n;
  return [-1, -1, -1, -1, -1, -1];
};

/**
 * Removing a cell keeps its owner in one piece if the owner's cells around it
 * form one unbroken arc (a local test, enough on a hex grid).
 */
const staysWhole = (around: number[], owner: number): boolean => {
  let runs = 0;
  for (let k = 0; k < 6; k++) {
    const here = around[k] === owner;
    const prev = around[(k + 5) % 6] === owner;
    if (here && !prev) runs++;
  }
  const all = around.every((o) => o === owner);
  return runs === 1 && !all;
};

/** Cell deepest inside a set (most steps from its edge), ties to the centroid. */
const deepest = (cells: number[]): number => {
  const inSet = new Set(cells);
  const depth = new Map<number, number>();
  let frontier = cells.filter(
    (c) => neighbours(c).some((n) => !inSet.has(n)) || neighbours(c).length < 6,
  );
  for (const c of frontier) depth.set(c, 0);
  let d = 0;
  while (frontier.length > 0) {
    d++;
    const next: number[] = [];
    for (const c of frontier)
      for (const n of neighbours(c))
        if (inSet.has(n) && !depth.has(n)) {
          depth.set(n, d);
          next.push(n);
        }
    frontier = next;
  }
  const cx = cells.reduce((s, c) => s + cellCentre(c).x, 0) / cells.length;
  const cy = cells.reduce((s, c) => s + cellCentre(c).y, 0) / cells.length;
  let best = cells[0] ?? 0;
  let bestScore = -Infinity;
  for (const c of cells) {
    const p = cellCentre(c);
    const score = (depth.get(c) ?? 0) * 100 - Math.hypot(p.x - cx, p.y - cy);
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best;
};

export const buildAtlas = (src: AtlasSource): BuiltAtlas => {
  const noise = makeNoise(hashString(src.version));
  const subIndex = new Map(src.subs.map((s, i) => [s.sub, i]));
  for (const s of src.subs) {
    if (!src.regions.some((r) => r.id === s.region))
      throw new Error(`${s.sub}: unknown region ${s.region}`);
    for (const n of s.near)
      if (subIndex.get(n) === undefined)
        throw new Error(`${s.sub}: near ${n} is not in the atlas`);
  }

  // 1. Target sizes.
  const landCells = Math.round(CELL_COUNT * LAND);
  const weight = src.subs.map((s) => Math.sqrt(s.members));
  const subCells = apportion(weight, landCells, MIN_CELLS);
  const regionTarget = src.regions.map((r) =>
    src.subs.reduce(
      (sum, s, i) => (s.region === r.id ? sum + (subCells[i] ?? 0) : sum),
      0,
    ),
  );

  // 2. Continents.
  const continent = new Int16Array(CELL_COUNT).fill(-1);
  const inBounds = (c: number) => {
    const p = cellCentre(c);
    return p.x > EDGE && p.x < MAP_W - EDGE && p.y > EDGE && p.y < MAP_H - EDGE;
  };
  const free = (c: number, r: number) =>
    continent[c] === -1 &&
    inBounds(c) &&
    ring2(c).every((n) => continent[n] === -1 || continent[n] === r);
  const priority = (c: number, reg: SourceRegion) => {
    const p = cellCentre(c);
    const a = (reg.angle * Math.PI) / 180;
    const dx = p.x - reg.x;
    const dy = p.y - reg.y;
    const u = (dx * Math.cos(a) + dy * Math.sin(a)) / reg.stretch;
    const v = (-dx * Math.sin(a) + dy * Math.cos(a)) * reg.stretch;
    return Math.hypot(u, v) * (0.3 + 1.5 * noise(p) ** 1.4);
  };
  const heaps = src.regions.map(() => new Heap());
  const have = src.regions.map(() => 0);
  const stuck = src.regions.map(() => false);
  src.regions.forEach((reg, r) => {
    const c = cellAt(reg);
    heaps[r]?.push(0, c);
  });
  for (;;) {
    let r = -1;
    let best = Infinity;
    for (let i = 0; i < src.regions.length; i++) {
      const ratio = (have[i] ?? 0) / (regionTarget[i] ?? 1);
      if (!stuck[i] && ratio < 1 && ratio < best) {
        best = ratio;
        r = i;
      }
    }
    if (r < 0) break;
    const reg = src.regions[r];
    const heap = heaps[r];
    if (!reg || !heap) break;
    let claimed = false;
    while (heap.size > 0) {
      const c = heap.pop();
      if (c === undefined || !free(c, r)) continue;
      continent[c] = r;
      have[r] = (have[r] ?? 0) + 1;
      for (const n of neighbours(c))
        if (continent[n] === -1) heap.push(priority(n, reg), n);
      claimed = true;
      break;
    }
    if (!claimed) stuck[r] = true;
  }
  // Fill small lakes so continents read as solid land.
  const seen = new Uint8Array(CELL_COUNT);
  for (let c = 0; c < CELL_COUNT; c++) {
    if (continent[c] !== -1 || seen[c]) continue;
    const comp: number[] = [];
    const touch = new Set<number>();
    let open = false;
    const stack = [c];
    seen[c] = 1;
    while (stack.length > 0) {
      const x = stack.pop() ?? 0;
      comp.push(x);
      if (neighbours(x).length < 6) open = true;
      for (const n of neighbours(x)) {
        const o = continent[n] ?? -1;
        if (o >= 0) touch.add(o);
        else if (!seen[n]) {
          seen[n] = 1;
          stack.push(n);
        }
      }
    }
    const [only] = [...touch];
    if (!open && touch.size === 1 && only !== undefined && comp.length < 40)
      for (const x of comp) continent[x] = only;
  }

  // 3. Countries inside each continent.
  const owner = new Int16Array(CELL_COUNT).fill(-1);
  src.regions.forEach((reg, r) => {
    const cells: number[] = [];
    for (let c = 0; c < CELL_COUNT; c++) if (continent[c] === r) cells.push(c);
    const members = src.subs
      .map((s, i) => ({ s, i }))
      .filter(({ s }) => s.region === reg.id);
    const quota = apportion(
      members.map(({ i }) => subCells[i] ?? MIN_CELLS),
      cells.length,
      MIN_CELLS,
    );
    const inCont = new Set(cells);
    const snap = (p: Point): Point => {
      const c = cellAt(p);
      if (inCont.has(c)) return p;
      let best = cells[0] ?? 0;
      let bd = Infinity;
      for (const x of cells) {
        const q = cellCentre(x);
        const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
        if (d < bd) {
          bd = d;
          best = x;
        }
      }
      return cellCentre(best);
    };

    // Force layout of seeds. Radius of each country if it were a disc.
    const radius = quota.map((q) => Math.sqrt((q * CELL_AREA) / Math.PI));
    const centre = cellCentre(deepest(cells));
    const rand = mulberry32(hashString(reg.id));
    // Largest sub in the middle, the rest spread around it in source order.
    const order = members
      .map((m, j) => ({ j, w: m.s.members }))
      .sort((a, b) => b.w - a.w);
    const pos: Point[] = members.map(() => ({ ...centre }));
    order.forEach(({ j }, n) => {
      if (n === 0) return;
      const a = (n / members.length) * Math.PI * 2 + rand() * 0.3;
      const d = 25 + rand() * 25;
      pos[j] = snap({
        x: centre.x + Math.cos(a) * d,
        y: centre.y + Math.sin(a) * d,
      });
    });
    const local = new Map(members.map((m, j) => [m.s.sub, j]));
    const links: Array<[number, number]> = [];
    members.forEach((m, j) => {
      for (const n of m.s.near) {
        const k = local.get(n);
        if (k !== undefined) links.push([j, k]);
      }
    });
    for (let it = 0; it < 300; it++) {
      const step = 0.5 * (1 - it / 300) + 0.05;
      const move = pos.map(() => ({ x: 0, y: 0 }));
      for (let a = 0; a < pos.length; a++)
        for (let b = a + 1; b < pos.length; b++) {
          const pa = pos[a];
          const pb = pos[b];
          const ma = move[a];
          const mb = move[b];
          if (!pa || !pb || !ma || !mb) continue;
          const dx = pb.x - pa.x;
          const dy = pb.y - pa.y;
          const d = Math.hypot(dx, dy) || 0.01;
          const want = ((radius[a] ?? 1) + (radius[b] ?? 1)) * 0.95;
          if (d < want) {
            const f = ((want - d) / d) * 0.5;
            ma.x -= dx * f;
            ma.y -= dy * f;
            mb.x += dx * f;
            mb.y += dy * f;
          }
        }
      for (const [a, b] of links) {
        const pa = pos[a];
        const pb = pos[b];
        const ma = move[a];
        const mb = move[b];
        if (!pa || !pb || !ma || !mb) continue;
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const d = Math.hypot(dx, dy) || 0.01;
        const want = (radius[a] ?? 1) + (radius[b] ?? 1);
        if (d > want) {
          const f = ((d - want) / d) * 0.3;
          ma.x += dx * f;
          ma.y += dy * f;
          mb.x -= dx * f;
          mb.y -= dy * f;
        }
      }
      pos.forEach((p, j) => {
        const m = move[j];
        if (!m) return;
        // A gentle pull to the middle keeps the layout compact.
        m.x += (centre.x - p.x) * 0.01;
        m.y += (centre.y - p.y) * 0.01;
        pos[j] = snap({ x: p.x + m.x * step, y: p.y + m.y * step });
      });
    }

    // Grow countries from their seeds, always growing the emptiest one.
    const seedCells: number[] = [];
    for (const p of pos) {
      let c = cellAt(p);
      if (!inCont.has(c) || seedCells.includes(c)) {
        c =
          cells
            .filter((x) => !seedCells.includes(x))
            .sort((x, y) => {
              const a = cellCentre(x);
              const b = cellCentre(y);
              return (
                Math.hypot(a.x - p.x, a.y - p.y) -
                Math.hypot(b.x - p.x, b.y - p.y)
              );
            })[0] ?? c;
      }
      seedCells.push(c);
    }
    // Grow every country from its seed, always the emptiest one next, then
    // hand leftover cells to a neighbour. Returns local owner per cell.
    const grow = (seeds: number[]): Map<number, number> => {
      const own = new Map<number, number>();
      const heapsC = members.map(() => new Heap());
      const got = members.map(() => 0);
      const done = members.map(() => false);
      seeds.forEach((c, j) => heapsC[j]?.push(0, c));
      for (;;) {
        let j = -1;
        let best = Infinity;
        for (let k = 0; k < members.length; k++) {
          const ratio = (got[k] ?? 0) / (quota[k] ?? 1);
          if (!done[k] && ratio < 1 && ratio < best) {
            best = ratio;
            j = k;
          }
        }
        if (j < 0) break;
        const heap = heapsC[j];
        const seed = seeds[j];
        if (!heap || seed === undefined) break;
        const s = cellCentre(seed);
        let claimed = false;
        while (heap.size > 0) {
          const c = heap.pop();
          if (c === undefined || own.has(c)) continue;
          own.set(c, j);
          got[j] = (got[j] ?? 0) + 1;
          for (const n of neighbours(c))
            if (!own.has(n) && inCont.has(n)) {
              const p = cellCentre(n);
              heap.push(
                Math.hypot(p.x - s.x, p.y - s.y) * (0.8 + 0.4 * noise(p)),
                n,
              );
            }
          claimed = true;
          break;
        }
        if (!claimed) done[j] = true;
      }
      let left = cells.filter((c) => !own.has(c));
      while (left.length > 0) {
        const still: number[] = [];
        for (const c of left) {
          const n = neighbours(c).find((x) => own.has(x));
          const o = n === undefined ? undefined : own.get(n);
          if (o === undefined) still.push(c);
          else own.set(c, o);
        }
        if (still.length === left.length) break;
        left = still;
      }
      // Even out sizes: hand border cells from fuller countries (by share of
      // their target) to emptier neighbours, never cutting a country in two.
      const size = members.map(() => 0);
      for (const j of own.values()) size[j] = (size[j] ?? 0) + 1;
      const fill = (j: number) => (size[j] ?? 0) / (quota[j] ?? 1);
      // Prefer cells that sit in a dent of the receiving country (3+ of its
      // cells around), so borders stay smooth instead of growing tendrils.
      let need = 3;
      for (let pass = 0; pass < 300 && need > 0; pass++) {
        let moved = false;
        for (const [c, a] of own) {
          if (seeds[a] === c) continue;
          const around = ring6(c).map((n) => (n < 0 ? -1 : (own.get(n) ?? -1)));
          let target = -1;
          for (const b of around)
            if (
              b >= 0 &&
              b !== a &&
              fill(a) - fill(b) > 1 / (quota[a] ?? 1) &&
              around.filter((x) => x === b).length >= need
            )
              if (target < 0 || fill(b) < fill(target)) target = b;
          if (target < 0 || !staysWhole(around, a)) continue;
          own.set(c, target);
          size[a] = (size[a] ?? 0) - 1;
          size[target] = (size[target] ?? 0) + 1;
          moved = true;
        }
        if (!moved) need--;
      }
      return own;
    };
    // Fitness: near links that touch, minus cells off each country's target.
    const fitness = (own: Map<number, number>): number => {
      const touch = new Set<number>();
      const size = members.map(() => 0);
      let border = 0;
      for (const [c, j] of own) {
        size[j] = (size[j] ?? 0) + 1;
        for (const n of neighbours(c)) {
          const o = own.get(n);
          if (o !== undefined && o !== j) {
            touch.add(j * 1000 + o);
            border++;
          }
        }
      }
      const links10 =
        10 * links.filter(([a, b]) => touch.has(a * 1000 + b)).length;
      const off = size.reduce(
        (sum, n, j) => sum + Math.abs(n - (quota[j] ?? 0)),
        0,
      );
      // Shorter inner borders mean rounder countries.
      return links10 - off - border * 0.05;
    };
    // Hill-climb: swap two seeds whenever that makes more near links touch.
    let seeds = seedCells;
    let own = grow(seeds);
    let score = fitness(own);
    for (let pass = 0; pass < 4; pass++) {
      let better = false;
      for (let a = 0; a < seeds.length; a++)
        for (let b = a + 1; b < seeds.length; b++) {
          const trial = [...seeds];
          trial[a] = seeds[b] ?? 0;
          trial[b] = seeds[a] ?? 0;
          const o = grow(trial);
          const sc = fitness(o);
          if (sc > score) {
            seeds = trial;
            own = o;
            score = sc;
            better = true;
          }
        }
      if (!better) break;
    }
    for (const [c, j] of own) owner[c] = members[j]?.i ?? -1;
  });

  // Label points, shades.
  const cellsOf = src.subs.map((): number[] => []);
  for (let c = 0; c < CELL_COUNT; c++) {
    const o = owner[c] ?? -1;
    if (o >= 0) cellsOf[o]?.push(c);
  }
  const adjacent = src.subs.map(() => new Set<number>());
  for (let c = 0; c < CELL_COUNT; c++) {
    const o = owner[c] ?? -1;
    if (o < 0) continue;
    for (const n of neighbours(c)) {
      const p = owner[n] ?? -1;
      if (p >= 0 && p !== o) adjacent[o]?.add(p);
    }
  }
  // Greedy colouring, biggest first: neighbours never share a shade.
  const shade = src.subs.map(() => -1);
  [...src.subs.keys()]
    .sort((a, b) => (cellsOf[b]?.length ?? 0) - (cellsOf[a]?.length ?? 0))
    .forEach((i) => {
      const used = new Set([...(adjacent[i] ?? [])].map((n) => shade[n]));
      let s = 0;
      while (used.has(s)) s++;
      shade[i] = s;
    });

  const subs = src.subs.map((s, i) => {
    const cells = cellsOf[i] ?? [];
    if (cells.length === 0) throw new Error(`${s.sub} got no land`);
    const p = cellCentre(deepest(cells));
    return {
      sub: s.sub,
      region: s.region,
      members: s.members,
      x: Math.round(p.x),
      y: Math.round(p.y),
      shade: shade[i] ?? 0,
    };
  });
  const regions = src.regions.map((r, ri) => {
    const cells: number[] = [];
    for (let c = 0; c < CELL_COUNT; c++) if (continent[c] === ri) cells.push(c);
    const p = cellCentre(deepest(cells));
    return { id: r.id, name: r.name, x: Math.round(p.x), y: Math.round(p.y) };
  });
  return {
    version: src.version,
    note: 'Generated by scripts/build-atlas.ts from scripts/atlas-source.json; do not edit by hand. Our own atlas (ADR 0002, ADR 0005).',
    regions,
    subs,
    cells: encodeOwners(owner),
  };
};

/** Share of `near` links whose two countries share a border. */
export const linkStats = (src: AtlasSource, owners: ArrayLike<number>) => {
  const idx = new Map(src.subs.map((s, i) => [s.sub, i]));
  const touching = new Set<string>();
  for (let c = 0; c < owners.length; c++) {
    const o = owners[c] ?? -1;
    if (o < 0) continue;
    for (const n of neighbours(c)) {
      const p = owners[n] ?? -1;
      if (p >= 0 && p !== o) touching.add(`${o}:${p}`);
    }
  }
  let total = 0;
  let ok = 0;
  for (const [i, s] of src.subs.entries())
    for (const n of s.near) {
      const j = idx.get(n);
      if (j === undefined || src.subs[j]?.region !== s.region) continue;
      total++;
      if (touching.has(`${i}:${j}`)) ok++;
    }
  return { total, ok };
};

export const SOURCE: AtlasSource = source;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const built = buildAtlas(SOURCE);
  const out = new URL('../src/shared/atlas.json', import.meta.url);
  writeFileSync(out, JSON.stringify(built, null, 1) + '\n');
  const { decodeOwners } = await import('../src/shared/hexgrid');
  const { total, ok } = linkStats(SOURCE, decodeOwners(built.cells));
  console.log(
    `atlas ${built.version}: ${built.subs.length} countries, ${built.regions.length} continents, ${ok}/${total} near links share a border`,
  );
}
