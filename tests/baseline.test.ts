import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { baselinePick } from '../src/server/clues/baseline';
import { isUsable, liveSource, rawCandidates } from '../src/server/clues/live';
import type { PostLike, SubPost } from '../src/server/clues/live';

const post = (i: number, over: Partial<PostLike> = {}): PostLike => ({
  id: `p${i}`,
  title: `AITA for posting in r/AmItheAsshole number ${i} today?`,
  permalink: `/r/AmItheAsshole/comments/p${i}`,
  nsfw: false,
  spoiler: false,
  stickied: false,
  removed: false,
  ...over,
});
const inSub = (p: PostLike): SubPost => ({ sub: 'AmItheAsshole', post: p });

void test('baseline keeps posts as they are: no filters, no redaction', () => {
  const posts = [
    post(1, { nsfw: true }),
    post(2, { stickied: true, title: 'Rules' }),
    post(3, { spoiler: true }),
    post(4, { distinguishedBy: 'moderator' }),
    post(5),
  ].map(inSub);
  assert.equal(posts.filter((p) => isUsable(p.post)).length, 1);
  const picked = baselinePick(posts, '2026-12-02');
  assert.equal(picked.length, 5);
  assert.ok(picked.some((c) => c.title.includes('r/AmItheAsshole')));
  assert.ok(picked.some((c) => c.title === 'Rules'));
});

void test('baseline is random per day but repeatable', () => {
  const posts = Array.from({ length: 20 }, (_, i) => inSub(post(i)));
  const ids = (d: string) => baselinePick(posts, d).map((c) => c.id);
  assert.deepEqual(ids('2026-12-02'), ids('2026-12-02'));
  assert.notDeepEqual(ids('2026-12-02'), ids('2026-12-03'));
});

void test('live and baseline start from the same raw posts', async () => {
  const asked: string[] = [];
  const topPosts = async (sub: string) => {
    asked.push(sub);
    return [
      post(1, { id: `${sub}-1` }),
      post(2, { id: `${sub}-2`, nsfw: true }),
    ];
  };
  const raw = await rawCandidates(topPosts, '2026-12-02');
  const rawIds = new Set(raw.map((p) => p.post.id));
  const live = await liveSource(topPosts).candidates('2026-12-02');
  assert.ok(live.length > 0);
  assert.ok(live.every((c) => rawIds.has(c.id)));
  assert.ok(baselinePick(raw, '2026-12-02').every((c) => rawIds.has(c.id)));
  assert.equal(new Set(asked).size, 15);
});

const filesUnder = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? filesUnder(join(dir, e.name))
      : e.name.endsWith('.ts') || e.name.endsWith('.tsx')
        ? [join(dir, e.name)]
        : [],
  );

void test('no game code imports the baseline', () => {
  const importers = filesUnder('src')
    .filter((f) => !f.endsWith(join('clues', 'baseline.ts')))
    .filter((f) => /clues\/baseline/.test(readFileSync(f, 'utf8')));
  assert.deepEqual(importers, []);
});
