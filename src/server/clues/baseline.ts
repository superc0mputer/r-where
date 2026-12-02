import type { Clue } from '../../shared/clue';
import { ROUNDS_PER_DAY } from '../../shared/constants';
import { hashString, mulberry32 } from '../../shared/rng';
import type { PostLike } from './live';

export type SubPost = { sub: string; post: PostLike };

/**
 * The naive baseline for evals (claim C-05): 5 random top posts with no
 * filters, no redaction and no region spread. Same input posts as `live`, same
 * day seed, so numbers compare like with like.
 *
 * Eval runner only. Deliberately not a ClueSource and not a ClueMode, so the
 * game cannot select it (see sources.ts).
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
