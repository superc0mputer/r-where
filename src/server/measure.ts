import type { Store } from './ports';

/** Redis key holding the last measurement as JSON (issue #28). */
export const MEMBERS_KEY = 'atlas:members';

/** Prefix of the log line `scripts/apply-members.ts` reads back from `devvit logs`. */
export const MEMBERS_LOG_PREFIX = 'ATLAS_MEMBERS ';

export type MembersMeasurement = {
  measuredAt: string;
  /** Subscriber count per sub; null when Reddit gave no count. */
  counts: Record<string, number | null>;
};

/** Reads a subscriber count; the Devvit wiring passes the Reddit API in. */
export type CountReader = (sub: string) => Promise<number | undefined>;

/**
 * Reads the subscriber count of every sub, a few at a time, and keeps the
 * result in the store. A failed read becomes null instead of failing all.
 */
export const measureMembers = async (
  subs: string[],
  read: CountReader,
  store: Store,
  now: Date,
  batch = 8,
): Promise<MembersMeasurement> => {
  const counts: Record<string, number | null> = {};
  for (let i = 0; i < subs.length; i += batch) {
    const slice = subs.slice(i, i + batch);
    const got = await Promise.all(
      slice.map(async (sub) => {
        try {
          const n = await read(sub);
          return typeof n === 'number' && n >= 0 ? n : null;
        } catch {
          return null;
        }
      }),
    );
    slice.forEach((sub, j) => {
      counts[sub] = got[j] ?? null;
    });
  }
  const result: MembersMeasurement = { measuredAt: now.toISOString(), counts };
  await store.set(MEMBERS_KEY, JSON.stringify(result));
  return result;
};

/** Number of subs that got a count. */
export const measuredCount = (m: MembersMeasurement): number =>
  Object.values(m.counts).filter((n) => n !== null).length;
