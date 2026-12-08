import type { Point } from './api';
import { ATLAS, landBox } from './atlas';
import { MAP_H, MAP_W } from './constants';
import type { Box } from './labels';

/** Sea kept round the land in the feed splash, in map units. */
const MARGIN = 20;

// Sizes on screen, the same on every device (the map zooms to fill the frame).
/** The pin, tip to top, in screen pixels. */
export const PIN_PX = 44;
/** The pin's height in its own units (Pin.tsx: tip to the top of the head). */
export const PIN_UNITS = 31.5;
/** The score badge's height in screen pixels. */
export const BADGE_PX = 26;
/** The score badge's width over its height. */
export const BADGE_ASPECT = 3.3;

/**
 * Below this scale (screen px per map unit) the continent names would wrap
 * and crowd the pin: none show. Every feed frame from about 360 x 250 px up
 * is above it.
 */
export const NAMES_MIN_PPU = 0.36;
/** How far above its continent's name point the pin lands, in map units. */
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
 * Where the landed pin and its badge sit at a scale, in map units: the pin
 * from tip to top, the badge beside the head.
 */
export const markBoxes = (at: Point, ppu: number): Box[] => {
  const pinU = PIN_PX / PIN_UNITS / ppu;
  const badgeH = BADGE_PX / ppu;
  const ballY = at.y - 21 * pinU; // the middle of the pin's head
  const badgeX = at.x + 8 * pinU;
  return [
    {
      x0: at.x - 12 * pinU,
      y0: at.y - PIN_UNITS * pinU,
      x1: at.x + 12 * pinU,
      y1: at.y,
    },
    {
      x0: badgeX,
      y0: ballY - badgeH / 2,
      x1: badgeX + badgeH * BADGE_ASPECT,
      y1: ballY + badgeH / 2,
    },
  ];
};

/**
 * What the feed splash shows. Before it lands, the pin tries the two biggest
 * communities of other continents in the middle of the map, so the usual
 * feed frames (about 1:1 to 3:1) never cut it off.
 */
export const splashScene = (): SplashScene => {
  const box = landBox();
  const bySize = [...ATLAS.subs].sort((a, b) => b.members - a.members);
  const biggest = bySize[0];
  if (!biggest) throw new Error('empty atlas');
  // The pin lands on the biggest continent, on its biggest community above
  // the continent's name, so neither the pin nor the badge beside its head
  // covers a name (tests/splash.test.ts measures this at every feed scale).
  const name = ATLAS.regions.find((r) => r.id === biggest.region);
  const top =
    (name &&
      bySize.find(
        (s) => s.region === biggest.region && s.y < name.y - ABOVE_NAME,
      )) ||
    biggest;
  const hops: Point[] = [];
  const tried = new Set([top.region]);
  for (const s of bySize) {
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
