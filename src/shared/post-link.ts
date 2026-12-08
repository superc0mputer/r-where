/** A Reddit post permalink, as Devvit gives it: "/r/<sub>/comments/<id>/…". */
const PERMALINK = /^\/r\/[A-Za-z0-9_]+\/comments\/[A-Za-z0-9_/-]*$/;

/**
 * The permalink if it is a Reddit post path, else null. Only this ever goes
 * into a GuessResult (ADR 0008), so the Open post button can only lead to a
 * post on reddit.com, whatever a clue source or stored data holds.
 */
export const redditPermalink = (p: unknown): string | null =>
  typeof p === 'string' && PERMALINK.test(p) ? p : null;

/** The full post URL for a permalink, or null when it is not a Reddit post path. */
export const postUrl = (p: string | null): string | null => {
  const ok = redditPermalink(p);
  return ok ? `https://www.reddit.com${ok}` : null;
};
