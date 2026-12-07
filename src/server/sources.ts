import type { ClueMode } from '../shared/api';
import type { ClueSource } from './ports';
import { cachedSource } from './clues/cached';
import { fakeSource } from './clues/fake';

/**
 * Fallback order per mode. live -> last live pool -> cached -> fake, so a
 * failing API never leaves the day empty. `live` and `lastLive` are injected
 * by the Devvit entry (they need reddit and Redis). See docs/adr/0003.
 */
export const sourcesFor = (
  mode: ClueMode,
  live?: ClueSource,
  lastLive?: ClueSource,
): ClueSource[] => {
  const chain: ClueSource[] = [];
  if (mode === 'live' && live) chain.push(live);
  if (mode === 'live' && lastLive) chain.push(lastLive);
  if (mode !== 'fake') chain.push(cachedSource());
  chain.push(fakeSource());
  return chain;
};

export const CLUE_MODES: ClueMode[] = ['fake', 'cached', 'live'];

export const parseMode = (s: unknown): ClueMode =>
  CLUE_MODES.find((m) => m === s) ?? 'fake';
