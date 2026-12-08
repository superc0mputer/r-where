/**
 * One example per call. `satisfies` makes CI fail if a contract type changes
 * and the examples are not updated. Also used by tests and docs.
 */
import type {
  CommentRequest,
  CommentResponse,
  DayResponse,
  ErrorResponse,
  GuessRequest,
  GuessResponse,
  ResultResponse,
  SplashResponse,
} from './api';

export const exampleDay = {
  type: 'day',
  dayId: '2026-12-02',
  atlasVersion: 'v1-countries',
  rounds: [
    {
      round: 0,
      title: 'Landlord says the banging pipes are normal',
      body: null,
      mode: 'fake',
    },
  ],
  me: { username: 'cartographer', streak: 3, results: [] },
} satisfies DayResponse;

export const exampleGuessRequest = {
  dayId: '2026-12-02',
  round: 0,
  x: 410,
  y: 600,
} satisfies GuessRequest;

export const exampleGuess = {
  type: 'guess',
  result: {
    round: 0,
    pin: { x: 410, y: 600 },
    truth: { sub: 'Plumbing', region: 'home', x: 440, y: 620 },
    nearest: 'Plumbing',
    distance: 36,
    score: 4176,
    permalink: '/r/Plumbing/comments/abc123/water_heater_pilot_keeps_going_out/',
  },
  crowd: { n: 12, pins: [{ x: 380, y: 590 }] },
  done: false,
} satisfies GuessResponse;

export const exampleResult = {
  type: 'result',
  dayId: '2026-12-02',
  total: 18250,
  maxTotal: 25000,
  rank: 4,
  players: 31,
  streak: 3,
  results: [],
  commented: false,
} satisfies ResultResponse;

export const exampleCommentRequest = {
  dayId: '2026-12-02',
} satisfies CommentRequest;

export const exampleComment = {
  type: 'comment',
  commentId: 't1_abc123',
  text: 'r/wheredaily 2026-12-02 · 18,250 / 25,000\n\n🟩🟨🟩🟥🟩\n\n🔥 3-day streak · rank 4 of 31',
} satisfies CommentResponse;

export const exampleError = {
  type: 'error',
  code: 'already_guessed',
  message: 'Round 0 already has your pin.',
} satisfies ErrorResponse;

export const exampleSplash = {
  type: 'splash',
  dayId: '2026-12-09',
  dayNumber: 2,
  players: 1284,
  me: { streak: 3, total: null },
} satisfies SplashResponse;
