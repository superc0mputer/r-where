/** One-line copy for first-time players. Feeds claim C-01 (seconds to first pin). */
export const SPLASH_LINE =
  'Read a real post from yesterday. Pin the community it came from.';

export const FIRST_PIN_HINT = 'Tap where this was posted';

/** The hint shows on the player's first round until their first pin, then never again. */
export const showFirstPinHint = (
  played: number,
  round: number,
  hasPin: boolean,
): boolean => played === 0 && round === 0 && !hasPin;
