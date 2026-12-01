import type { ClueMode, ClueView } from './api';

/** A clue with its answer. Stored server-side only, never sent before a guess. */
export type Clue = {
  id: string;
  sub: string;
  title: string;
  body: string | null;
  permalink: string | null;
  mode: ClueMode;
};

export const toView = (c: Clue, round: number): ClueView => ({
  round,
  title: c.title,
  body: c.body,
  mode: c.mode,
});
