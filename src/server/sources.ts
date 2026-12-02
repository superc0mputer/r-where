import type { ClueMode } from '../shared/api';
import type { ClueSource } from './ports';
import { cachedSource } from './clues/cached';
import { fakeSource } from './clues/fake';

/**
 * Fallback order per mode. live -> cached -> fake, so a failing API never
 * leaves the day empty. `live` is injected by the Devvit entry (needs reddit).
 */
export const sourcesFor = (mode: ClueMode, live?: ClueSource): ClueSource[] => {
  const chain: ClueSource[] = [];
  if (mode === 'live' && live) chain.push(live);
  if (mode !== 'fake') chain.push(cachedSource());
  chain.push(fakeSource());
  return chain;
};

export const CLUE_MODES: ClueMode[] = ['fake', 'cached', 'live'];

export const parseMode = (s: unknown): ClueMode =>
  CLUE_MODES.find((m) => m === s) ?? 'fake';
