import { Hono } from 'hono';
import type { Context } from 'hono';
import type { ErrorResponse, GuessRequest } from '../shared/api';
import { dayIdFor, isDayId } from '../shared/day';
import type { Game } from './game';
import { GameError } from './game';

export type AppDeps = {
  /** Resolved per request, so the clue mode can change without a redeploy. */
  game: () => Promise<Game>;
  /** Current player. Devvit: the Reddit user. Preview: a header or a default. */
  username: (c: Context) => Promise<string>;
  now?: () => Date;
};

const statusFor = {
  bad_request: 400,
  not_found: 404,
  already_guessed: 409,
  out_of_order: 409,
  not_finished: 409,
} as const;

const fail = (c: Context, err: unknown) => {
  if (err instanceof GameError) {
    return c.json<ErrorResponse>(
      { type: 'error', code: err.code, message: err.message },
      statusFor[err.code],
    );
  }
  console.error(err);
  return c.json<ErrorResponse>(
    { type: 'error', code: 'internal', message: 'Something went wrong.' },
    500,
  );
};

/** Public game API under /api. Same code on Devvit, in tests and in the preview. */
export const createApi = ({
  game,
  username,
  now = () => new Date(),
}: AppDeps) => {
  const api = new Hono();

  api.get('/health', (c) => c.json({ ok: true }));

  api.get('/day', async (c) => {
    try {
      const q = c.req.query('dayId');
      const dayId = isDayId(q) ? q : dayIdFor(now());
      return c.json(await (await game()).day(dayId, await username(c)));
    } catch (err) {
      return fail(c, err);
    }
  });

  api.post('/guess', async (c) => {
    try {
      const body = await c.req
        .json<Partial<GuessRequest>>()
        .catch(() => ({}) as Partial<GuessRequest>);
      if (
        !isDayId(body.dayId) ||
        typeof body.round !== 'number' ||
        typeof body.x !== 'number' ||
        typeof body.y !== 'number'
      ) {
        throw new GameError('bad_request', 'Expected {dayId, round, x, y}.');
      }
      const req: GuessRequest = {
        dayId: body.dayId,
        round: body.round,
        x: body.x,
        y: body.y,
      };
      return c.json(await (await game()).guess(req, await username(c)));
    } catch (err) {
      return fail(c, err);
    }
  });

  api.get('/result', async (c) => {
    try {
      const q = c.req.query('dayId');
      if (!isDayId(q))
        throw new GameError('bad_request', 'Expected ?dayId=YYYY-MM-DD.');
      return c.json(await (await game()).result(q, await username(c)));
    } catch (err) {
      return fail(c, err);
    }
  });

  return api;
};
