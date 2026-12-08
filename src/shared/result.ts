import type { ErrorCode, GuessResult } from './api';
import { MAX_ROUND_SCORE } from './constants';

/** The rounds in the order they were played. */
export const inOrder = (rounds: GuessResult[]): GuessResult[] =>
  [...rounds].sort((a, b) => a.round - b.round);

/**
 * The round the player knew best: highest score, earliest on a tie. Its sub
 * gets the "Join" button on the result card.
 */
export const bestRound = (rounds: GuessResult[]): GuessResult | undefined =>
  inOrder(rounds).reduce<GuessResult | undefined>(
    (best, r) => (!best || r.score > best.score ? r : best),
    undefined,
  );

/** Share of a round's points, 0..1, for the bar in the round strip. */
export const roundShare = (score: number): number =>
  Math.min(1, Math.max(0, score / MAX_ROUND_SCORE));

/** Where "Join r/<sub>" goes: Devvit can't subscribe a player to another sub (ADR 0006). */
export const subUrl = (sub: string): string =>
  `https://www.reddit.com/r/${encodeURIComponent(sub)}`;

export const streakLine = (streak: number): string => `${streak}-day streak`;

/** The "Comment my result" button, from first tap to the server's answer. */
export type CommentState =
  | { kind: 'idle' }
  | { kind: 'posting' }
  | { kind: 'posted'; again: boolean }
  | { kind: 'failed'; message: string; retry: boolean };

/** When the request never got an answer (offline, timeout): worth another tap. */
export const COMMENT_FAILED: CommentState = {
  kind: 'failed',
  message: 'The comment didn’t go through.',
  retry: true,
};

/**
 * The button state after the server refused. Already commented counts as
 * posted. Not found means no Reddit poster (local preview) or a logged-out
 * player: the server's own words say which, and retrying won't help. A server
 * error is worth another tap; its raw message (e.g. "HTTP 502") is not shown.
 */
export const commentRefused = (
  code: ErrorCode,
  message: string,
): CommentState =>
  code === 'already_commented'
    ? { kind: 'posted', again: true }
    : code === 'not_found'
      ? { kind: 'failed', message, retry: false }
      : code === 'internal'
        ? COMMENT_FAILED
        : {
            kind: 'failed',
            message: 'This result can’t be posted.',
            retry: false,
          };

/** The result card's headline, by the share of the day's points you got. */
export const headlineFor = (total: number, maxTotal: number): string => {
  const f = maxTotal > 0 ? total / maxTotal : 0;
  if (f >= 0.8) return 'Spot on today!';
  if (f >= 0.6) return 'Sharp mapping!';
  if (f >= 0.4) return 'Nicely pinned!';
  return 'Tough map today!';
};
