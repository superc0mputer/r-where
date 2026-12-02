import type { ClueSource } from '../ports';
import type { Clue } from '../../shared/clue';
import { ATLAS } from '../../shared/atlas';
import { redact, truncate } from '../../shared/redact';
import { hashString, mulberry32 } from '../../shared/rng';

/** Minimal view of a Reddit post, so this module is testable without Devvit. */
export type PostLike = {
  id: string;
  title: string;
  body?: string | undefined;
  permalink: string;
  nsfw: boolean;
  spoiler: boolean;
  stickied: boolean;
  removed: boolean;
  distinguishedBy?: string | undefined;
};

export type TopPostsFn = (sub: string) => Promise<PostLike[]>;

export const MIN_TITLE_WORDS = 6;
export const BODY_CHARS = 200;

/** Clue rules: SFW, no spoilers, no mod or pinned posts, at least 6 words. */
export const isUsable = (p: PostLike): boolean =>
  !p.nsfw &&
  !p.spoiler &&
  !p.stickied &&
  !p.removed &&
  !p.distinguishedBy &&
  p.title.trim().split(/\s+/).length >= MIN_TITLE_WORDS;

export const toClue = (p: PostLike, sub: string): Clue => {
  const body = p.body?.trim()
    ? truncate(redact(p.body.trim(), sub), BODY_CHARS)
    : null;
  return {
    id: p.id,
    sub,
    title: redact(p.title, sub),
    body,
    permalink: p.permalink,
    mode: 'live',
  };
};

export type SubPost = { sub: string; post: PostLike };

/**
 * The raw posts a day starts from: the day's seed picks `subsPerDay` atlas subs
 * and asks each for its top posts. No filter, no redaction. Both `liveSource`
 * and the eval baseline start here, so they compare on the same inputs.
 */
export const rawCandidates = async (
  topPosts: TopPostsFn,
  dayId: string,
  subsPerDay = 15,
): Promise<SubPost[]> => {
  const rand = mulberry32(hashString(`live:${dayId}`));
  const subs = ATLAS.subs
    .map((s) => ({ s, k: rand() }))
    .sort((a, b) => a.k - b.k)
    .slice(0, subsPerDay)
    .map((x) => x.s.sub);
  const lists = await Promise.allSettled(
    subs.map(async (sub) =>
      (await topPosts(sub)).map((post) => ({ sub, post })),
    ),
  );
  return lists.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
};

/** Yesterday's top posts from atlas subs, filtered and redacted (playlist.ts makes the final pick). */
export const liveSource = (
  topPosts: TopPostsFn,
  subsPerDay = 15,
): ClueSource => ({
  mode: 'live',
  candidates: async (dayId) =>
    (await rawCandidates(topPosts, dayId, subsPerDay))
      .filter((p) => isUsable(p.post))
      .map((p) => toClue(p.post, p.sub)),
});
