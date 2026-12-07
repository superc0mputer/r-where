import type { ResultResponse } from './api';
import { MAX_ROUND_SCORE } from './constants';

/** One square per round: green ≥ 80% of the round's points, yellow ≥ 40%, else red. */
export const squareFor = (score: number): string => {
  const f = score / MAX_ROUND_SCORE;
  return f >= 0.8 ? '🟩' : f >= 0.4 ? '🟨' : '🟥';
};

/**
 * The player's result as a Reddit comment. Spoiler-free: scores and squares
 * only, never a sub name or a clue, so it can sit under the day's post.
 */
export const shareText = (r: ResultResponse): string => {
  const n = (x: number) => x.toLocaleString('en-US');
  const squares = [...r.results]
    .sort((a, b) => a.round - b.round)
    .map((x) => squareFor(x.score))
    .join('');
  const streak = r.streak === 1 ? '1-day streak' : `${r.streak}-day streak`;
  return [
    `r/wheredaily ${r.dayId} · ${n(r.total)} / ${n(r.maxTotal)}`,
    squares,
    `🔥 ${streak} · rank ${r.rank} of ${r.players}`,
  ].join('\n\n');
};

/** User flair text for the streak; Reddit flair can't hold commas. */
export const streakFlair = (streak: number): string =>
  `🔥 ${streak}-day r/wheredaily streak`;
