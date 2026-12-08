import type { Store } from '../ports';

export const memoryStore = (): Store => {
  const kv = new Map<string, string>();
  const hashes = new Map<string, Map<string, string>>();
  const zsets = new Map<string, Map<string, number>>();
  const hash = (k: string) => hashes.get(k) ?? hashes.set(k, new Map()).get(k)!;
  const zset = (k: string) => zsets.get(k) ?? zsets.set(k, new Map()).get(k)!;
  return {
    get: async (k) => kv.get(k),
    set: async (k, v) => void kv.set(k, v),
    setIfAbsent: async (k, v) => {
      const had = kv.get(k);
      if (had !== undefined) return had;
      kv.set(k, v);
      return v;
    },
    hSet: async (k, fields) => {
      const h = hash(k);
      for (const [f, v] of Object.entries(fields)) h.set(f, v);
    },
    hGetAll: async (k) => Object.fromEntries(hash(k)),
    zAdd: async (k, m, s) => void zset(k).set(m, s),
    zRank: async (k, m) => {
      const z = zset(k);
      if (!z.has(m)) return undefined;
      const sorted = [...z.entries()].sort(
        (a, b) => a[1] - b[1] || a[0].localeCompare(b[0]),
      );
      return sorted.findIndex(([member]) => member === m);
    },
    zCard: async (k) => zset(k).size,
    del: async (...keys) => {
      for (const k of keys) {
        kv.delete(k);
        hashes.delete(k);
        zsets.delete(k);
      }
    },
  };
};
