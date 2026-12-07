import type { ClueSource } from '../ports';
import type { Clue } from '../../shared/clue';
import { ATLAS } from '../../shared/atlas';
import { redact, stripMarkdown, truncate } from '../../shared/redact';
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

export type RejectReason =
  | 'nsfw'
  | 'spoiler'
  | 'stickied'
  | 'removed'
  | 'mod'
  | 'short'
  | 'grim';

/**
 * Topics a casual daily game shouldn't serve, whatever Reddit's NSFW flag
 * says: violence, death, sexual content, slurs, swearing. Whole words, any
 * case. Kept narrow on purpose: "dead", "kill", "cancer" alone hit games,
 * films and charities (Dead Space, Kill Bill, Cancer Research).
 */
export const GRIM_WORDS = [
  'rape', 'raped', 'rapist', 'sexual', 'porn', 'nude', 'naked',
  'murder', 'murdered', 'killed', 'killing', 'shooting',
  'suicide', 'died', 'dies', 'funeral', 'terminal cancer',
  'abuse', 'abused', 'sexual assault', 'kidnapping', 'n-word', 'nazi', 'genocide',
  // Swearing: fine on Reddit, but not in a clue card judges see.
  'fuck', 'fucking', 'fucked', 'shit', 'shitty', 'bullshit', 'cunt', 'bitch',
];
const GRIM = new RegExp(`\\b(${GRIM_WORDS.join('|')})\\b`, 'i');

/** Why a post can't be a clue, or null if it can. */
export const rejectReason = (p: PostLike): RejectReason | null => {
  if (p.nsfw) return 'nsfw';
  if (p.spoiler) return 'spoiler';
  if (p.stickied) return 'stickied';
  if (p.removed) return 'removed';
  if (p.distinguishedBy) return 'mod';
  if (p.title.trim().split(/\s+/).length < MIN_TITLE_WORDS) return 'short';
  // Only the part of the body a player would see counts.
  if (GRIM.test(p.title) || GRIM.test((p.body ?? '').slice(0, BODY_CHARS)))
    return 'grim';
  return null;
};

/** Clue rules: SFW, no spoilers, no mod or pinned posts, at least 6 words. */
export const isUsable = (p: PostLike): boolean => rejectReason(p) === null;

export const toClue = (p: PostLike, sub: string): Clue => {
  const body = p.body?.trim()
    ? truncate(redact(stripMarkdown(p.body), sub), BODY_CHARS)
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

/** Prefix of the log line the "test live clues" menu item writes. */
export const LIVE_TEST_LOG_PREFIX = 'LIVE_TEST ';

export type LiveReport = {
  seed: string;
  ms: number;
  subs: string[];
  raw: number;
  rejected: Partial<Record<RejectReason, number>>;
  usable: number;
  picks: Array<{ sub: string; title: string; body: string | null }>;
  /** Up to 25 usable candidates, redacted and cut to 100 chars (Devvit cuts long log lines). */
  sample: Array<{ sub: string; title: string }>;
};

/**
 * Builds a day's playlist from live posts without saving anything, and
 * reports what happened. For the moderator menu: check clue quality before a
 * real day is made. Server log only; the client never sees it.
 */
export const liveReport = async (
  topPosts: TopPostsFn,
  seed: string,
  pick: (pool: Clue[], dayId: string) => Clue[],
  now: () => number = Date.now,
  subsPerDay = 15,
): Promise<LiveReport> => {
  const start = now();
  const raw = await rawCandidates(topPosts, seed, subsPerDay);
  const rejected: Partial<Record<RejectReason, number>> = {};
  const pool: Clue[] = [];
  for (const { sub, post } of raw) {
    const why = rejectReason(post);
    if (why) rejected[why] = (rejected[why] ?? 0) + 1;
    else pool.push(toClue(post, sub));
  }
  const picks = pick(pool, seed);
  return {
    seed,
    ms: now() - start,
    subs: [...new Set(raw.map((r) => r.sub))],
    raw: raw.length,
    rejected,
    usable: pool.length,
    picks: picks.map((c) => ({
      sub: c.sub,
      title: c.title,
      body: c.body && truncate(c.body, 80),
    })),
    sample: pool
      .slice(0, 25)
      .map((c) => ({ sub: c.sub, title: truncate(c.title, 100) })),
  };
};
