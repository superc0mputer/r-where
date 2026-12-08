import type { Clue } from './clue';

/** Longest teaser we put in a feed title; Reddit allows 300 characters. */
export const TEASER_MAX = 110;

const clip = (s: string, max: number): string => {
  // Redaction can leave a leading "…"; a teaser reads better without it.
  const t = s.replace(/\s+/g, ' ').replace(/^[\s…]+/, '').trim();
  const chars = Array.from(t); // by code point, so an emoji is never cut in half
  if (chars.length <= max) return t;
  const cut = chars.slice(0, max - 1).join('');
  const space = cut.lastIndexOf(' ');
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s,;:.!?-]+$/, '')}…`;
};

/**
 * The daily post's title: it teases the day's first clue, so every day's post
 * looks different in the feed. The clue title is already redacted (no sub
 * name). Sample clues never go in a title (AGENTS.md), so fake days get a
 * plain dated title.
 */
export const postTitle = (
  dayId: string,
  first: Pick<Clue, 'title' | 'mode'> | undefined,
): string =>
  first && first.mode !== 'fake'
    ? `Where was this posted? “${clip(first.title, TEASER_MAX)}”`
    : `Where was this posted? Today’s r/wheredaily map, ${dayId}`;
