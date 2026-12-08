import type { Point } from './api';
import { ATLAS, landBox } from './atlas';
import { MAP_H, MAP_W } from './constants';

/** Sea kept round the land in the feed splash, in map units. */
const MARGIN = 20;
/** How far above its continent's name the pin lands, so its badge clears it. */
const ABOVE_NAME = 20;

export type SplashScene = {
  /** The map area the splash frames: the land plus a little sea. */
  view: { x: number; y: number; w: number; h: number };
  /** Where the pin lands: a big community just above its continent's name. */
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
  const biggest = ATLAS.subs.reduce((a, b) => (b.members > a.members ? b : a));
  // The pin lands on the biggest continent, on its biggest community that
  // sits above the continent's name: the score badge goes above the pin, so
  // neither covers the name.
  const region = ATLAS.regions.find((r) => r.id === biggest.region);
  const top =
    [...ATLAS.subs]
      .sort((a, b) => b.members - a.members)
      .find(
        (s) =>
          s.region === biggest.region &&
          region !== undefined &&
          s.y < region.y - ABOVE_NAME,
      ) ?? biggest;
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
