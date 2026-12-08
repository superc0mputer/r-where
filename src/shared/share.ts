import type { ResultResponse } from './api';
import { MAX_ROUND_SCORE } from './constants';

export type Band = 'high' | 'mid' | 'low';

/** A round's band: high ≥ 80% of the round's points, mid ≥ 40%, else low. The
 * result comment and the game's hexagons use the same bands. */
export const bandFor = (score: number): Band => {
  const f = score / MAX_ROUND_SCORE;
  return f >= 0.8 ? 'high' : f >= 0.4 ? 'mid' : 'low';
};

const SQUARE: Record<Band, string> = { high: '🟩', mid: '🟨', low: '🟥' };

/** One square per round: green, yellow or red by band. */
export const squareFor = (score: number): string => SQUARE[bandFor(score)];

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
