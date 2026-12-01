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

/**
 * Yesterday's top posts from atlas subs. `subsPerDay` bounds API calls; the
 * day's seed picks which subs are asked (see playlist.ts for the final pick).
 */
export const liveSource = (
  topPosts: TopPostsFn,
  subsPerDay = 15,
): ClueSource => ({
  mode: 'live',
  candidates: async (dayId) => {
    const rand = mulberry32(hashString(`live:${dayId}`));
    const subs = ATLAS.subs
      .map((s) => ({ s, k: rand() }))
      .sort((a, b) => a.k - b.k)
      .slice(0, subsPerDay)
      .map((x) => x.s);
    const lists = await Promise.allSettled(
      subs.map(async (s) =>
        (await topPosts(s.sub)).filter(isUsable).map((p) => toClue(p, s.sub)),
      ),
    );
    return lists.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
  },
});
