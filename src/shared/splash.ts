import type { Point } from './api';
import { ATLAS, landBox } from './atlas';
import { MAP_H, MAP_W } from './constants';

/** Sea kept round the land in the feed splash, in map units. */
const MARGIN = 20;

export type SplashScene = {
  /** The map area the splash frames: the land plus a little sea. */
  view: { x: number; y: number; w: number; h: number };
  /** Where the pin lands: the biggest community, the most recognisable spot. */
  pin: Point & { sub: string };
  /** Two spots the pin tries first. */
  hops: Point[];
};

/**
 * What the feed splash shows. Before it lands, the pin tries the two biggest
 * communities of other continents in the middle of the map, so the usual
 * feed frames (about 1:1 to 3:1) never cut it off.
 */
export const splashScene = (): SplashScene => {
  const box = landBox();
  const top = ATLAS.subs.reduce((a, b) => (b.members > a.members ? b : a));
  const hops: Point[] = [];
  const tried = new Set([top.region]);
  for (const s of [...ATLAS.subs].sort((a, b) => b.members - a.members)) {
    if (hops.length === 2) break;
    const mid =
      s.x > MAP_W * 0.26 &&
      s.x < MAP_W * 0.74 &&
      s.y > MAP_H * 0.43 &&
      s.y < MAP_H * 0.71;
    if (!mid || tried.has(s.region)) continue;
    tried.add(s.region);
    hops.push({ x: Math.round(s.x), y: Math.round(s.y) });
  }
  return {
    view: {
      x: Math.round(box.x0 - MARGIN),
      y: Math.round(box.y0 - MARGIN),
      w: Math.round(box.x1 - box.x0 + 2 * MARGIN),
      h: Math.round(box.y1 - box.y0 + 2 * MARGIN),
    },
    pin: { sub: top.sub, x: Math.round(top.x), y: Math.round(top.y) },
    hops,
  };
};
