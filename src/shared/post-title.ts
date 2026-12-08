/** The day the game started: Where Daily #1. */
export const FIRST_DAY = '2026-12-08';

const DAY_MS = 86_400_000;

/** The day's number, counting FIRST_DAY as #1 (never below 1). */
export const dayNumber = (dayId: string): number =>
  Math.max(
    1,
    Math.round(
      (Date.parse(`${dayId}T00:00:00Z`) - Date.parse(`${FIRST_DAY}T00:00:00Z`)) /
        DAY_MS,
    ) + 1,
  );

/**
 * The daily post's title, like other daily games: "Where Daily #2 - Wednesday,
 * December 9, 2026". The date is the UTC day the map belongs to. No clue text,
 * so a sample clue can never reach a title (AGENTS.md).
 */
export const postTitle = (dayId: string): string => {
  const date = new Date(`${dayId}T00:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return `Where Daily #${dayNumber(dayId)} - ${date}`;
};
