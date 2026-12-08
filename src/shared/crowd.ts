export const FIRST_PLAYER_LINE = 'Nobody else has played this round yet';

/** The crowd count includes the player's own pin, so 1 means nobody else yet. */
export const isFirstPlayer = (crowdN: number): boolean => crowdN <= 1;

/**
 * The crowd pill after a guess. Counts other players only (n includes you)
 * and says what the blue haze on the map is.
 */
export const crowdLine = (crowdN: number): string => {
  const others = crowdN - 1;
  if (others <= 0) return FIRST_PLAYER_LINE;
  return `Blue haze: where ${others} other ${others === 1 ? 'player' : 'players'} pinned`;
};
