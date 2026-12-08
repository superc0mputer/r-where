/**
 * The contract between client (src/client) and server (src/server).
 * Changing a type here needs an ADR (see AGENTS.md). Examples live in examples.ts
 * and are type-checked in CI, so they cannot drift from these types.
 */

/** Which pipeline produced the day's clues. See docs/adr/0003-clue-modes.md. */
export type ClueMode = 'fake' | 'cached' | 'live';

export type Point = { x: number; y: number };

/** A clue as the client sees it before guessing: never contains the answer. */
export type ClueView = {
  round: number; // 0-based
  title: string;
  body: string | null;
  mode: ClueMode;
};

export type GuessResult = {
  round: number;
  pin: Point;
  truth: { sub: string; region: string } & Point;
  nearest: string; // sub closest to the pin
  distance: number; // map units, rounded
  score: number; // 0..MAX_ROUND_SCORE
  /** The real post's Reddit permalink, only after the guess (ADR 0008); null for sample clues. */
  permalink: string | null;
};

export type CrowdView = {
  /** Number of players who pinned this round, including you. */
  n: number;
  /** Up to CROWD_SAMPLE pins from other players, never usernames. */
  pins: Point[];
};

/** GET /api/day */
export type DayResponse = {
  type: 'day';
  dayId: string; // YYYY-MM-DD (UTC)
  atlasVersion: string;
  rounds: ClueView[];
  me: { username: string; streak: number; results: GuessResult[] };
};

/** POST /api/guess */
export type GuessRequest = { dayId: string; round: number } & Point;

export type GuessResponse = {
  type: 'guess';
  result: GuessResult;
  crowd: CrowdView;
  done: boolean;
};

/** GET /api/result?dayId= */
export type ResultResponse = {
  type: 'result';
  dayId: string;
  total: number;
  maxTotal: number;
  rank: number; // 1 = best
  players: number;
  streak: number;
  results: GuessResult[];
  /** True once the player's result comment for this day is posted (ADR 0007). */
  commented: boolean;
};

/** POST /api/comment: posts the player's spoiler-free result as a comment, as them (ADR 0006). */
export type CommentRequest = { dayId: string };

export type CommentResponse = {
  type: 'comment';
  commentId: string;
  /** The text that was posted, so the client can show it. Never names a sub. */
  text: string;
};

export type ErrorCode =
  | 'bad_request'
  | 'not_found'
  | 'already_guessed'
  | 'out_of_order'
  | 'not_finished'
  | 'already_commented'
  | 'internal';

export type ErrorResponse = { type: 'error'; code: ErrorCode; message: string };
