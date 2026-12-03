import type { Point } from './api';
import { MAX_ROUND_SCORE } from './constants';
import type { AtlasSub } from './atlas';
import { ATLAS, countryAt } from './atlas';

/** Within this many map units of the true sub counts as an exact hit. */
export const EXACT_RADIUS = 15;
/** Distance at which the score falls to 1/e of the maximum. */
export const DECAY = 200;

export const distance = (a: Point, b: Point): number =>
  Math.hypot(a.x - b.x, a.y - b.y);

/** Same curve as the playtest page, so results stay comparable. */
export const scoreFor = (d: number): number =>
  d < EXACT_RADIUS
    ? MAX_ROUND_SCORE
    : Math.round(MAX_ROUND_SCORE * Math.exp(-d / DECAY));

/**
 * Full points only inside the true country. Outside it, points fall off with
 * distance to its centre and never reach the maximum, even right next door.
 */
export const scorePin = (pin: Point, truth: AtlasSub): number =>
  countryAt(pin)?.sub === truth.sub
    ? MAX_ROUND_SCORE
    : Math.min(
        MAX_ROUND_SCORE - 1,
        Math.round(MAX_ROUND_SCORE * Math.exp(-distance(pin, truth) / DECAY)),
      );

/** The country under the pin, or the nearest one when the pin is at sea. */
export const subUnder = (p: Point): AtlasSub => countryAt(p) ?? nearestSub(p);

export const nearestSub = (
  p: Point,
  subs: AtlasSub[] = ATLAS.subs,
): AtlasSub => {
  let best = subs[0];
  if (!best) throw new Error('atlas has no subs');
  for (const s of subs) if (distance(p, s) < distance(p, best)) best = s;
  return best;
};
