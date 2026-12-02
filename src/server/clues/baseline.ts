import type { Clue } from '../../shared/clue';
import { ROUNDS_PER_DAY } from '../../shared/constants';
import { hashString, mulberry32 } from '../../shared/rng';
import type { SubPost } from './live';

/**
 * The naive baseline for evals (claim C-05): 5 random top posts with no
 * filters, no redaction and no region spread. Takes the same raw posts as
 * `live` (from `rawCandidates`), so numbers compare like with like.
 *
 * Eval runner only. Deliberately not a ClueSource and not a ClueMode, and no
 * game code imports it (a test checks). Its clues carry mode 'live' because the
 * contract has no baseline mode: the eval runner must record which picker made
 * each result.
 */
export const baselinePick = (
  posts: SubPost[],
  dayId: string,
  n: number = ROUNDS_PER_DAY,
): Clue[] => {
  const rand = mulberry32(hashString(`baseline:${dayId}`));
  return posts
    .map((p) => ({ p, k: rand() }))
    .sort((a, b) => a.k - b.k)
    .slice(0, n)
    .map(({ p }) => ({
      id: p.post.id,
      sub: p.sub,
      title: p.post.title,
      body: p.post.body?.trim() ? p.post.body.trim() : null,
      permalink: p.post.permalink,
      mode: 'live',
    }));
};
