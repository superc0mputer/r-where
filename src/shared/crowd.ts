/** The crowd count includes the player's own pin, so 1 means nobody else yet. */
export const isFirstPlayer = (crowdN: number): boolean => crowdN <= 1;
