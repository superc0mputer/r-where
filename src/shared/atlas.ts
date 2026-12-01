import raw from './atlas.json';
import type { Point } from './api';

export type AtlasRegion = { id: string; name: string } & Point;
export type AtlasSub = { sub: string; region: string } & Point;
export type Atlas = {
  version: string;
  regions: AtlasRegion[];
  subs: AtlasSub[];
};

/**
 * Our own hand-made atlas (docs/adr/0002-own-atlas.md). Renderer and scoring
 * read only this shape, so coordinates can be swapped without code changes.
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
