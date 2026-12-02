import { test } from 'node:test';
import assert from 'node:assert/strict';
import { memoryStore } from '../src/server/store/memory';
import { createGame } from '../src/server/game';
import type { ClueSource } from '../src/server/ports';
import type { ClueMode } from '../src/shared/api';
import { SAMPLE_CLUES } from '../src/shared/fixtures/sample-clues';

const source = (mode: ClueMode): ClueSource => ({
  mode,
  candidates: async () => SAMPLE_CLUES.map((c) => ({ ...c, mode })),
});

void test('two requests at the same moment get the same day', async () => {
  const store = memoryStore();
  const a = createGame(store, [source('live')]);
  const b = createGame(store, [source('cached')]);
  const [dayA, dayB] = await Promise.all([
    a.ensureDay('2026-12-02'),
    b.ensureDay('2026-12-02'),
  ]);
  assert.deepEqual(dayA, dayB);
  assert.deepEqual(await b.ensureDay('2026-12-02'), dayA);
});

void test('a failed day creation does not block the next request', async () => {
  const store = memoryStore();
  let calls = 0;
  const flaky: ClueSource = {
    mode: 'live',
    candidates: async () => {
      calls += 1;
      if (calls === 1) throw new Error('reddit down');
      return SAMPLE_CLUES.map((c) => ({ ...c, mode: 'live' as const }));
    },
  };
  const game = createGame(store, [flaky]);
  await assert.rejects(game.ensureDay('2026-12-02'));
  const day = await game.ensureDay('2026-12-02');
  assert.equal(day.mode, 'live');
});
