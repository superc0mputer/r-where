import type { Clue } from './clue';
import { ROUNDS_PER_DAY } from './constants';
import { findSub } from './atlas';
import { hashString, mulberry32 } from './rng';

/**
 * Pick the day's rounds from a candidate pool: same result for the same dayId,
 * only subs on the atlas, one clue per sub, regions spread out where possible.
 */
export const pickPlaylist = (
  pool: Clue[],
  dayId: string,
  n: number = ROUNDS_PER_DAY,
): Clue[] => {
  const rand = mulberry32(hashString(dayId));
  const usable = pool.filter((c) => findSub(c.sub));
  const shuffled = usable
    .map((c) => ({ c, k: rand() }))
    .sort((a, b) => a.k - b.k)
    .map((x) => x.c);

  const picked: Clue[] = [];
  const subs = new Set<string>();
  const regions = new Set<string>();
  // First pass: new sub and new region. Second pass: new sub only.
  for (const strict of [true, false]) {
    for (const c of shuffled) {
      if (picked.length >= n) break;
      const s = findSub(c.sub);
      if (!s || subs.has(s.sub)) continue;
      if (strict && regions.has(s.region)) continue;
      picked.push(c);
      subs.add(s.sub);
      regions.add(s.region);
    }
  }
  return picked;
};
