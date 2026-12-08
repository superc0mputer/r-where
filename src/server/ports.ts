import type { ClueMode } from '../shared/api';
import type { Clue } from '../shared/clue';

/** The subset of Devvit Redis the game uses. Memory version for tests and preview. */
export type Store = {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string): Promise<void>;
  /** Sets only if the key is missing; returns the value stored afterwards (ours or the earlier one). */
  setIfAbsent(key: string, value: string): Promise<string>;
  hSet(key: string, fields: Record<string, string>): Promise<void>;
  hGetAll(key: string): Promise<Record<string, string>>;
  zAdd(key: string, member: string, score: number): Promise<void>;
  /** Ascending rank (0 = lowest score), undefined if missing. */
  zRank(key: string, member: string): Promise<number | undefined>;
  zCard(key: string): Promise<number>;
  /** Deletes keys of any type; missing keys are ignored. */
  del(...keys: string[]): Promise<void>;
};

/** Produces candidate clues for a day. See docs/adr/0003-clue-modes.md. */
export type ClueSource = {
  mode: ClueMode;
  candidates(dayId: string): Promise<Clue[]>;
};
