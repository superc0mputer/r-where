import { redis } from '@devvit/web/server';
import type { Store } from '../ports';

/** Devvit Redis behind the Store port. */
export const devvitStore = (): Store => ({
  get: async (k) => (await redis.get(k)) ?? undefined,
  set: async (k, v) => void (await redis.set(k, v)),
  setIfAbsent: async (k, v) => {
    await redis.set(k, v, { nx: true });
    const stored = await redis.get(k);
    if (stored === undefined) throw new Error(`${k} vanished after SET NX`);
    return stored;
  },
  hSet: async (k, fields) => void (await redis.hSet(k, fields)),
  hGetAll: async (k) => (await redis.hGetAll(k)) ?? {},
  zAdd: async (k, member, score) =>
    void (await redis.zAdd(k, { member, score })),
  zRank: async (k, m) => (await redis.zRank(k, m)) ?? undefined,
  zCard: async (k) => await redis.zCard(k),
  del: async (...keys) => {
    if (keys.length > 0) await redis.del(...keys);
  },
});
