import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baselinePick } from '../src/server/clues/baseline';
import type { SubPost } from '../src/server/clues/baseline';
import { isUsable } from '../src/server/clues/live';
import { parseMode, sourcesFor } from '../src/server/sources';

const post = (i: number, over: Partial<SubPost['post']> = {}): SubPost => ({
  sub: 'AmItheAsshole',
  post: {
    id: `p${i}`,
    title: `AITA for posting in r/AmItheAsshole number ${i}?`,
    permalink: `/r/AmItheAsshole/comments/p${i}`,
    nsfw: false,
    spoiler: false,
    stickied: false,
    removed: false,
    ...over,
  },
});

void test('baseline keeps posts as they are: no filters, no redaction', () => {
  const posts = [
    post(1, { nsfw: true }),
    post(2, { stickied: true, title: 'Rules' }),
    post(3, { spoiler: true }),
    post(4, { distinguishedBy: 'moderator' }),
    post(5),
  ];
  assert.equal(posts.filter((p) => isUsable(p.post)).length, 1);
  const picked = baselinePick(posts, '2026-12-02');
  assert.equal(picked.length, 5);
  assert.ok(picked.some((c) => c.title.includes('r/AmItheAsshole')));
  assert.ok(picked.some((c) => c.title === 'Rules'));
});

void test('baseline is random per day but repeatable', () => {
  const posts = Array.from({ length: 20 }, (_, i) => post(i));
  const ids = (d: string) => baselinePick(posts, d).map((c) => c.id);
  assert.deepEqual(ids('2026-12-02'), ids('2026-12-02'));
  assert.notDeepEqual(ids('2026-12-02'), ids('2026-12-03'));
});

void test('the game can never select the baseline', () => {
  assert.equal(parseMode('baseline'), 'fake');
  const modes = new Set(
    (['fake', 'cached', 'live'] as const).flatMap((m) =>
      sourcesFor(m).map((s) => s.mode),
    ),
  );
  assert.deepEqual([...modes].sort(), ['cached', 'fake']);
});
