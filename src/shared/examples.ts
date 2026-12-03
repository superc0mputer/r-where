/**
 * One example per call. `satisfies` makes CI fail if a contract type changes
 * and the examples are not updated. Also used by tests and docs.
 */
import type {
  DayResponse,
  ErrorResponse,
  GuessRequest,
  GuessResponse,
  ResultResponse,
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
} satisfies ResultResponse;

export const exampleError = {
  type: 'error',
  code: 'already_guessed',
  message: 'Round 0 already has your pin.',
} satisfies ErrorResponse;
