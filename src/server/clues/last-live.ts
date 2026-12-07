import type { ClueSource, Store } from '../ports';
import type { Clue } from '../../shared/clue';
import { ROUNDS_PER_DAY } from '../../shared/constants';
import { previousDayId } from '../../shared/day';
import { pickPlaylist } from '../../shared/playlist';

/** Redis key: the last live candidate pool that could fill a day. */
export const LAST_LIVE_KEY = 'pool:lastLive';

/** A saved pool older than this is not served: better sample clues than stale news. */
export const MAX_POOL_AGE_DAYS = 3;

/** Days of earlier clues a fallback day must not repeat. */
export const NO_REPEAT_DAYS = 7;

type SavedPool = { savedAt: string; clues: Clue[] };

const isClueList = (v: unknown): v is Clue[] =>
  Array.isArray(v) &&
  v.every(
    (c) =>
      typeof c === 'object' &&
      c !== null &&
      'id' in c &&
      'sub' in c &&
      'title' in c,
  );

const isSavedPool = (v: unknown): v is SavedPool =>
  typeof v === 'object' &&
  v !== null &&
  'savedAt' in v &&
  typeof v.savedAt === 'string' &&
  'clues' in v &&
  isClueList(v.clues);

const parse = (raw: string | undefined): unknown => {
  if (!raw) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
};

const readPool = async (store: Store, now: Date): Promise<Clue[]> => {
  const v = parse(await store.get(LAST_LIVE_KEY));
  if (!isSavedPool(v)) return [];
  const ageDays = (now.getTime() - Date.parse(v.savedAt)) / 86_400_000;
  return ageDays <= MAX_POOL_AGE_DAYS ? v.clues : [];
};

/** Clue ids used by the days before `dayId`, so a fallback day repeats none. */
const usedRecently = async (store: Store, dayId: string) => {
  const used = new Set<string>();
  let d = dayId;
  for (let i = 0; i < NO_REPEAT_DAYS; i++) {
    d = previousDayId(d);
    const v = parse(await store.get(`day:${d}`));
    const clues =
      typeof v === 'object' && v !== null && 'clues' in v ? v.clues : [];
    if (isClueList(clues)) for (const c of clues) used.add(c.id);
  }
  return used;
};

/**
 * Wraps the live source: a pool that can fill a whole day is kept for
 * fallback. A degraded run (few subs answered) never replaces a good pool.
 */
export const rememberLive = (
  live: ClueSource,
  store: Store,
  now: () => Date = () => new Date(),
): ClueSource => ({
  mode: live.mode,
  candidates: async (dayId) => {
    const pool = await live.candidates(dayId);
    if (pickPlaylist(pool, dayId).length === ROUNDS_PER_DAY) {
      const saved: SavedPool = { savedAt: now().toISOString(), clues: pool };
      await store.set(LAST_LIVE_KEY, JSON.stringify(saved));
    }
    return pool;
  },
});

/**
 * Fallback when the Reddit API fails: real posts from the last good live pool
 * (at most 3 days old), minus clues used in the last 7 days. No hand-picking.
 */
export const lastLiveSource = (
  store: Store,
  now: () => Date = () => new Date(),
): ClueSource => ({
  mode: 'live',
  candidates: async (dayId) => {
    const used = await usedRecently(store, dayId);
    return (await readPool(store, now())).filter((c) => !used.has(c.id));
  },
});
