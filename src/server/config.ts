import type { ClueMode } from '../shared/api';
import type { Store } from './ports';
import type { ShowForm } from '@devvit/web/shared';
import { CLUE_MODES, parseMode } from './sources';

/** Redis key for the clue mode on Devvit (docs/adr/0003). */
export const CLUE_MODE_KEY = 'config:clueMode';

export const getClueMode = async (store: Store): Promise<ClueMode> =>
  parseMode(await store.get(CLUE_MODE_KEY));

/** Only the next day that gets created uses the new mode: a made day stays fixed. */
export const setClueMode = async (
  store: Store,
  mode: ClueMode,
): Promise<void> => {
  await store.set(CLUE_MODE_KEY, mode);
};

/** Reads the mode from a Devvit select field value (an array of strings). */
export const modeFromForm = (value: unknown): ClueMode | undefined => {
  const raw = Array.isArray(value) ? value[0] : value;
  return CLUE_MODES.find((m) => m === raw);
};

export const clueModeForm = (
  current: ClueMode,
): ShowForm<{ mode: string[] }> => ({
  name: 'clueMode',
  form: {
    title: 'r/wheredaily clue mode',
    description: `Now: ${current}. Applies from the next day that gets created.`,
    acceptLabel: 'Save',
    fields: [
      {
        type: 'select',
        name: 'mode',
        label: 'Clue mode',
        required: true,
        options: [
          { label: 'fake: sample clues', value: 'fake' },
          { label: 'cached: curated demo day', value: 'cached' },
          { label: 'live: yesterday on Reddit', value: 'live' },
        ],
        defaultValue: [current],
      },
    ],
  },
});
