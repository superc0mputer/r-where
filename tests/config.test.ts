import { test } from 'node:test';
import assert from 'node:assert/strict';
import { memoryStore } from '../src/server/store/memory';
import {
  CLUE_MODE_KEY,
  clueModeForm,
  getClueMode,
  modeFromForm,
  setClueMode,
} from '../src/server/config';
import { createGame } from '../src/server/game';
import { sourcesFor } from '../src/server/sources';
import type { ClueSource } from '../src/server/ports';
import { SAMPLE_CLUES } from '../src/shared/fixtures/sample-clues';

const stubLive: ClueSource = {
  mode: 'live',
  candidates: async () =>
    SAMPLE_CLUES.map((c) => ({ ...c, mode: 'live' as const })),
};

void test('clue mode defaults to fake and round-trips through the store', async () => {
  const store = memoryStore();
  assert.equal(await getClueMode(store), 'fake');
  await setClueMode(store, 'cached');
  assert.equal(await store.get(CLUE_MODE_KEY), 'cached');
  assert.equal(await getClueMode(store), 'cached');
});

void test('form value parsing accepts only known modes', () => {
  assert.equal(modeFromForm(['live']), 'live');
  assert.equal(modeFromForm('cached'), 'cached');
  assert.equal(modeFromForm(['nope']), undefined);
  assert.equal(modeFromForm(undefined), undefined);
  const field = clueModeForm('cached').form.fields[0];
  assert.ok(field?.type === 'select');
  assert.deepEqual(field.defaultValue, ['cached']);
});

void test('switching mode leaves a made day fixed and applies to the next day', async () => {
  const store = memoryStore();
  const gameNow = async () =>
    createGame(store, sourcesFor(await getClueMode(store), stubLive));
  const before = await (await gameNow()).ensureDay('2026-12-01');
  assert.equal(before.mode, 'fake');
  await setClueMode(store, 'live');
  const same = await (await gameNow()).ensureDay('2026-12-01');
  assert.deepEqual(same, before);
  const next = await (await gameNow()).ensureDay('2026-12-02');
  assert.equal(next.mode, 'live');
});
