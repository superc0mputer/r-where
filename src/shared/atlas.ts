import raw from './atlas.json';
import type { Point } from './api';
import { CELL_COUNT, decodeOwners, insideRings, ringsOf } from './hexgrid';

export type AtlasRegion = { id: string; name: string } & Point;
/** A country. x/y is its label point, deep inside it; scoring measures to it. */
export type AtlasSub = {
  sub: string;
  region: string;
  /** Approximate subscribers in millions (ADR 0005). */
  members: number;
  /** Fill shade within its continent; neighbours never share one. */
  shade: number;
} & Point;
export type Atlas = {
  version: string;
  regions: AtlasRegion[];
  subs: AtlasSub[];
};

/**
 * Our own atlas (docs/adr/0002-own-atlas.md, 0005-country-map.md), generated
 * by scripts/build-atlas.ts. Renderer and scoring read only this module.
 */
export const ATLAS: Atlas = {
  version: raw.version,
  regions: raw.regions,
  subs: raw.subs,
};

const bySub = new Map(ATLAS.subs.map((s) => [s.sub.toLowerCase(), s]));

export const findSub = (name: string): AtlasSub | undefined =>
  bySub.get(name.toLowerCase());

export const regionName = (id: string): string =>
  ATLAS.regions.find((r) => r.id === id)?.name ?? id;

export type Shape = {
  rings: Point[][];
  box: { x0: number; y0: number; x1: number; y1: number };
};

const shapeOf = (cells: number[]): Shape => {
  const rings = ringsOf(cells);
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const r of rings)
    for (const p of r) {
      x0 = Math.min(x0, p.x);
      y0 = Math.min(y0, p.y);
      x1 = Math.max(x1, p.x);
      y1 = Math.max(y1, p.y);
    }
  return { rings, box: { x0, y0, x1, y1 } };
};

type Shapes = { countries: Map<string, Shape>; continents: Map<string, Shape> };
let shapes: Shapes | null = null;

/** Country and continent outlines, built once from the cell grid on first use. */
export const atlasShapes = (): Shapes => {
  if (shapes) return shapes;
  const owners = decodeOwners(raw.cells);
  const cells = ATLAS.subs.map((): number[] => []);
  for (let c = 0; c < CELL_COUNT; c++) {
    const o = owners[c] ?? -1;
    if (o >= 0) cells[o]?.push(c);
  }
  const countries = new Map<string, Shape>();
  const byRegion = new Map<string, number[]>();
  ATLAS.subs.forEach((s, i) => {
    const own = cells[i] ?? [];
    countries.set(s.sub, shapeOf(own));
    byRegion.set(s.region, [...(byRegion.get(s.region) ?? []), ...own]);
  });
  const continents = new Map<string, Shape>();
  for (const [id, own] of byRegion) continents.set(id, shapeOf(own));
  shapes = { countries, continents };
  return shapes;
};

/** The box round all land, in map units. */
export const landBox = (): Shape['box'] => {
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const { box: b } of atlasShapes().continents.values()) {
    box.x0 = Math.min(box.x0, b.x0);
    box.y0 = Math.min(box.y0, b.y0);
    box.x1 = Math.max(box.x1, b.x1);
    box.y1 = Math.max(box.y1, b.y1);
  }
  return box;
};

/** The country under a point, or undefined over the sea. */
export const countryAt = (p: Point): AtlasSub | undefined => {
  const { countries } = atlasShapes();
  for (const s of ATLAS.subs) {
    const shape = countries.get(s.sub);
    if (!shape) continue;
    const { x0, y0, x1, y1 } = shape.box;
    if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) continue;
    if (insideRings(p, shape.rings)) return s;
  }
  return undefined;
};
