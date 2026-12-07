import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MEMBERS_KEY, measureMembers, measuredCount } from '../src/server/measure';
import { memoryStore } from '../src/server/store/memory';

void test('measure: reads every sub, failures become null, result is stored', async () => {
  const store = memoryStore();
  const counts: Record<string, number> = { a: 10, b: 2_000_000 };
  const result = await measureMembers(
    ['a', 'b', 'c', 'd'],
    async (sub) => {
      if (sub === 'd') throw new Error('not found');
      return counts[sub];
    },
    store,
    new Date('2026-12-07T12:00:00Z'),
    3,
  );
  assert.deepEqual(result.counts, { a: 10, b: 2_000_000, c: null, d: null });
  assert.equal(result.measuredAt, '2026-12-07T12:00:00.000Z');
  assert.equal(measuredCount(result), 2);
  assert.deepEqual(JSON.parse((await store.get(MEMBERS_KEY)) ?? '{}'), result);
});

void test('apply-members: rounds to 2 significant figures, keeps unmeasured subs', async () => {
  const { applyMembers, parseLog, toMillions } = await import('../scripts/apply-members');
  assert.equal(toMillions(50_123_456), 50);
  assert.equal(toMillions(1_234_567), 1.2);
  assert.equal(toMillions(34_567), 0.035);
  const m = parseLog(
    'noise\n2026-12-07 ATLAS_MEMBERS {"measuredAt":"2026-12-07T12:00:00.000Z","counts":{"askreddit":51000000,"funny":null,"pics":0}}\n',
  );
  const source = [
    '{',
    '  "note": "old",',
    '    { "sub": "AskReddit", "region": "frontpage", "members": 50, "near": [] },',
    '    { "sub": "funny", "region": "frontpage", "members": 66, "near": [] },',
    '    { "sub": "pics", "region": "frontpage", "members": 31, "near": [] }',
    '}',
  ].join('\n');
  const { text, updated, missing } = applyMembers(source, m);
  assert.equal(updated, 1);
  assert.deepEqual(missing, ['funny', 'pics']);
  assert.match(text, /"sub": "AskReddit", "region": "frontpage", "members": 51,/);
  assert.match(text, /"members": 66,/);
  assert.match(text, /measured from the Reddit API on 2026-12-07/);
});
