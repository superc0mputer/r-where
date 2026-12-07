import type { ClueSource, Store } from '../ports';
import type { Clue } from '../../shared/clue';
import { ROUNDS_PER_DAY } from '../../shared/constants';
import { previousDayId } from '../../shared/day';

/** Redis key: the last live candidate pool that could fill a day. */
export const LAST_LIVE_KEY = 'pool:lastLive';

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

const readPool = async (store: Store): Promise<Clue[]> => {
  const raw = await store.get(LAST_LIVE_KEY);
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    return isClueList(v) ? v : [];
  } catch {
    return [];
  }
};

const usedYesterday = async (store: Store, dayId: string) => {
  const raw = await store.get(`day:${previousDayId(dayId)}`);
  if (!raw) return new Set<string>();
  try {
    const v: unknown = JSON.parse(raw);
    const clues =
      typeof v === 'object' && v !== null && 'clues' in v ? v.clues : [];
    return new Set(isClueList(clues) ? clues.map((c) => c.id) : []);
  } catch {
    return new Set<string>();
  }
};

/** Wraps the live source: a pool big enough for a day is kept for fallback. */
export const rememberLive = (live: ClueSource, store: Store): ClueSource => ({
  mode: live.mode,
  candidates: async (dayId) => {
    const pool = await live.candidates(dayId);
    if (pool.length >= ROUNDS_PER_DAY)
      await store.set(LAST_LIVE_KEY, JSON.stringify(pool));
    return pool;
  },
});

/**
 * Fallback when the Reddit API fails: real posts from the last live pool,
 * minus the ones yesterday's day already used. No hand-picking needed.
 */
export const lastLiveSource = (store: Store): ClueSource => ({
  mode: 'live',
  candidates: async (dayId) => {
    const used = await usedYesterday(store, dayId);
    return (await readPool(store)).filter((c) => !used.has(c.id));
  },
});
