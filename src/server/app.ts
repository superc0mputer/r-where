import { Hono } from 'hono';
import type { Context } from 'hono';
import type {
  CommentRequest,
  CommentResponse,
  ErrorResponse,
  GuessRequest,
} from '../shared/api';
import { shareText } from '../shared/share';
import { dayIdFor, isDayId } from '../shared/day';
import type { Game } from './game';
import { GameError } from './game';

export type AppDeps = {
  /** Resolved per request, so the clue mode can change without a redeploy. */
  game: () => Promise<Game>;
  /** Current player. Devvit: the Reddit user. Preview: a header or a default. */
  username: (c: Context) => Promise<string>;
  now?: () => Date;
  /**
   * Posts a comment as the player and returns its id: under `dailyPostId`
   * (the day's daily post, ADR 0009), or under the post being played when the
   * day has none recorded. Devvit: reddit.submitComment as the user.
   */
  postComment?: (text: string, dailyPostId?: string) => Promise<string>;
  /** Best effort after the last round, e.g. the streak flair. Errors are logged. */
  onDayDone?: (user: string, streak: number) => Promise<void>;
};

/** Username the Devvit entry uses for logged-out players (src/server/index.ts). */
export const ANONYMOUS = 'anonymous';

const statusFor = {
  bad_request: 400,
  not_found: 404,
  already_guessed: 409,
  out_of_order: 409,
  not_finished: 409,
  already_commented: 409,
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
  postComment,
  onDayDone,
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

  api.get('/splash', async (c) => {
    try {
      const dayId = dayIdFor(now());
      const user = await username(c);
      const s = await (await game()).splash(dayId, user);
      // Logged-out players share one name: never show one stranger's score
      // or streak to everyone else in the feed (ADR 0010).
      return c.json(
        user === ANONYMOUS ? { ...s, me: { streak: 0, total: null } } : s,
      );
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
      const g = await game();
      const user = await username(c);
      const res = await g.guess(req, user);
      if (res.done && onDayDone) {
        try {
          await onDayDone(user, (await g.result(req.dayId, user)).streak);
        } catch (err) {
          console.error('onDayDone failed', err);
        }
      }
      return c.json(res);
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

  api.post('/comment', async (c) => {
    try {
      const body = await c.req
        .json<Partial<CommentRequest>>()
        .catch((): Partial<CommentRequest> => ({}));
      if (!isDayId(body.dayId))
        throw new GameError('bad_request', 'Expected {dayId}.');
      if (!postComment)
        throw new GameError('not_found', 'Comments only work on Reddit.');
      const user = await username(c);
      if (user === ANONYMOUS)
        throw new GameError('not_found', 'Log in to Reddit to comment.');
      const g = await game();
      const text = shareText(await g.result(body.dayId, user));
      if (!(await g.claimComment(body.dayId, user)))
        throw new GameError(
          'already_commented',
          'You already posted your result today.',
        );
      let commentId: string;
      try {
        commentId = await postComment(text, await g.dailyPost(body.dayId));
      } catch (err) {
        await g.releaseComment(body.dayId, user);
        throw err;
      }
      // The comment is up: a failed id write keeps the claim, so no repost.
      await g.markCommented(body.dayId, user, commentId).catch((err: unknown) => {
        console.error('markCommented failed', err);
      });
      return c.json<CommentResponse>({ type: 'comment', commentId, text });
    } catch (err) {
      return fail(c, err);
    }
  });

  return api;
};
