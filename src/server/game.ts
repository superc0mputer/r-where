import type {
  ClueMode,
  CrowdView,
  DayResponse,
  GuessRequest,
  GuessResponse,
  GuessResult,
  Point,
  ResultResponse,
  SplashResponse,
} from '../shared/api';
import { ATLAS, findSub } from '../shared/atlas';
import type { Clue } from '../shared/clue';
import { toView } from '../shared/clue';
import {
  CROWD_SAMPLE,
  MAP_H,
  MAP_W,
  MAX_DAY_SCORE,
  ROUNDS_PER_DAY,
} from '../shared/constants';
import { previousDayId } from '../shared/day';
import { pickPlaylist } from '../shared/playlist';
import { distance, scorePin, subUnder } from '../shared/scoring';
import type { ClueSource, Store } from './ports';
import { redditPermalink } from '../shared/post-link';
import { dayNumber } from '../shared/post-title';

export type StoredDay = {
  dayId: string;
  mode: ClueMode;
  createdAt: string;
  clues: Clue[];
};

const isStoredDay = (d: unknown): d is StoredDay =>
  typeof d === 'object' &&
  d !== null &&
  'dayId' in d &&
  typeof d.dayId === 'string' &&
  'clues' in d &&
  Array.isArray(d.clues);

const isPoint = (p: unknown): p is Point =>
  typeof p === 'object' &&
  p !== null &&
  'x' in p &&
  typeof p.x === 'number' &&
  'y' in p &&
  typeof p.y === 'number';

/** A stored guess, from before or after ADR 0008 (permalink may be missing). */
const isStoredGuess = (
  g: unknown,
): g is Omit<GuessResult, 'permalink'> & { permalink?: unknown } =>
  typeof g === 'object' &&
  g !== null &&
  'round' in g &&
  typeof g.round === 'number' &&
  'pin' in g &&
  isPoint(g.pin) &&
  'truth' in g &&
  isPoint(g.truth) &&
  'sub' in g.truth &&
  typeof g.truth.sub === 'string' &&
  'region' in g.truth &&
  typeof g.truth.region === 'string' &&
  'nearest' in g &&
  typeof g.nearest === 'string' &&
  'distance' in g &&
  typeof g.distance === 'number' &&
  'score' in g &&
  typeof g.score === 'number';

const parseDay = (raw: string): StoredDay => {
  const d: unknown = JSON.parse(raw);
  if (!isStoredDay(d)) throw new Error('stored day is malformed');
  return d;
};

export class GameError extends Error {
  constructor(
    readonly code:
      | 'bad_request'
      | 'not_found'
      | 'already_guessed'
      | 'out_of_order'
      | 'not_finished'
      | 'already_commented',
    message: string,
  ) {
    super(message);
  }
}

const k = {
  day: (d: string) => `day:${d}`,
  results: (d: string, u: string) => `results:${d}:${u}`,
  crowd: (d: string, r: number) => `crowd:${d}:${r}`,
  board: (d: string) => `board:${d}`,
  streak: (u: string) => `streak:${u}`,
  commented: (d: string, u: string) => `commented:${d}:${u}`,
  dailyPost: (d: string) => `dailyPost:${d}`,
};

/** Value of a comment claim that was given back after a failed post. */
const RELEASED = 'released';
const PENDING = 'pending:';

/** The comment key holds a comment id once posted; a claim or a released claim is not a post. */
const isPosted = (v: string | undefined): boolean =>
  v !== undefined && v !== RELEASED && !v.startsWith(PENDING);

export type Game = ReturnType<typeof createGame>;

/**
 * The game engine. Pure logic over the Store and ClueSource ports, so tests and
 * the local preview run the same code as Devvit.
 * `sources` are tried in order (e.g. live, cached, fake) until one fills a day.
 */
export const createGame = (store: Store, sources: ClueSource[]) => {
  const ensureDay = async (dayId: string): Promise<StoredDay> => {
    const existing = await store.get(k.day(dayId));
    if (existing) return parseDay(existing);
    for (const source of sources) {
      let pool: Clue[] = [];
      try {
        pool = await source.candidates(dayId);
      } catch (err) {
        console.error(`clue source ${source.mode} failed`, err);
      }
      const clues = pickPlaylist(pool, dayId);
      if (clues.length === ROUNDS_PER_DAY) {
        const day: StoredDay = {
          dayId,
          mode: source.mode,
          createdAt: new Date().toISOString(),
          clues,
        };
        // Two requests can build a day at once: the first write wins, both return it.
        const stored = await store.setIfAbsent(
          k.day(dayId),
          JSON.stringify(day),
        );
        return parseDay(stored);
      }
    }
    throw new Error(`no clue source could fill ${dayId}`);
  };

  const getResults = async (
    dayId: string,
    user: string,
  ): Promise<GuessResult[]> => {
    const raw = await store.get(k.results(dayId, user));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.every(isStoredGuess))
      throw new Error('stored results are malformed');
    // Results saved before ADR 0008 have no permalink: they read as null.
    return parsed.map((g) => ({ ...g, permalink: redditPermalink(g.permalink) }));
  };

  const getStreak = async (user: string): Promise<number> => {
    const s = await store.hGetAll(k.streak(user));
    return s.count ? Number(s.count) : 0;
  };

  const bumpStreak = async (user: string, dayId: string): Promise<number> => {
    const s = await store.hGetAll(k.streak(user));
    if (s.last === dayId) return Number(s.count ?? 1);
    const count =
      s.last === previousDayId(dayId) ? Number(s.count ?? 0) + 1 : 1;
    await store.hSet(k.streak(user), { last: dayId, count: String(count) });
    return count;
  };

  const crowdFor = async (
    dayId: string,
    round: number,
    user: string,
  ): Promise<CrowdView> => {
    const all = await store.hGetAll(k.crowd(dayId, round));
    const pins = Object.entries(all)
      .filter(([u]) => u !== user)
      .slice(-CROWD_SAMPLE)
      .map(([, v]) => {
        const [x, y] = v.split(',').map(Number);
        return { x: x ?? 0, y: y ?? 0 };
      });
    return { n: Object.keys(all).length, pins };
  };

  return {
    ensureDay,

    /**
     * Moderator tool (issue #60): forgets a day and everything played on it
     * (results, crowd pins, leaderboard, comment claims), then builds it again
     * from the current sources. Streaks and other days stay as they are.
     */
    async resetDay(dayId: string): Promise<StoredDay> {
      const rounds = Array.from({ length: ROUNDS_PER_DAY }, (_, r) => r);
      const crowds = await Promise.all(
        rounds.map((r) => store.hGetAll(k.crowd(dayId, r))),
      );
      const players = new Set(crowds.flatMap((c) => Object.keys(c)));
      await store.del(
        k.day(dayId),
        k.board(dayId),
        ...rounds.map((r) => k.crowd(dayId, r)),
        ...[...players].flatMap((u) => [
          k.results(dayId, u),
          k.commented(dayId, u),
        ]),
      );
      return await ensureDay(dayId);
    },

    /**
     * The feed splash's numbers (ADR 0010). Reads only: never builds the day,
     * so a feed impression costs no Reddit calls, and sends no clue data.
     */
    async splash(dayId: string, user: string): Promise<SplashResponse> {
      const [players, s, results] = await Promise.all([
        store.zCard(k.board(dayId)),
        store.hGetAll(k.streak(user)),
        getResults(dayId, user),
      ]);
      const current = s.last === dayId || s.last === previousDayId(dayId);
      return {
        type: 'splash',
        dayId,
        dayNumber: dayNumber(dayId),
        players,
        me: {
          streak: current && s.count ? Number(s.count) : 0,
          total:
            results.length >= ROUNDS_PER_DAY
              ? results.reduce((sum, r) => sum + r.score, 0)
              : null,
        },
      };
    },

    async day(dayId: string, user: string): Promise<DayResponse> {
      const d = await ensureDay(dayId);
      return {
        type: 'day',
        dayId,
        atlasVersion: ATLAS.version,
        rounds: d.clues.map(toView),
        me: {
          username: user,
          streak: await getStreak(user),
          results: await getResults(dayId, user),
        },
      };
    },

    async guess(req: GuessRequest, user: string): Promise<GuessResponse> {
      const { dayId, round, x, y } = req;
      if (
        ![round, x, y].every(Number.isFinite) ||
        x < 0 ||
        y < 0 ||
        x > MAP_W ||
        y > MAP_H
      ) {
        throw new GameError('bad_request', 'Pin must be inside the map.');
      }
      const d = await ensureDay(dayId);
      const clue = d.clues[round];
      if (!clue) throw new GameError('not_found', `No round ${round} today.`);
      const results = await getResults(dayId, user);
      if (results.some((r) => r.round === round)) {
        throw new GameError(
          'already_guessed',
          `Round ${round} already has your pin.`,
        );
      }
      if (round !== results.length) {
        throw new GameError(
          'out_of_order',
          `Play round ${results.length} first.`,
        );
      }
      const truth = findSub(clue.sub);
      if (!truth) throw new Error(`clue sub ${clue.sub} not on atlas`);
      const pin = { x: Math.round(x), y: Math.round(y) };
      const dist = distance(pin, truth);
      const result: GuessResult = {
        round,
        pin,
        truth: { sub: truth.sub, region: truth.region, x: truth.x, y: truth.y },
        nearest: subUnder(pin).sub,
        distance: Math.round(dist),
        score: scorePin(pin, truth),
        permalink: redditPermalink(clue.permalink),
      };
      const next = [...results, result];
      await store.set(k.results(dayId, user), JSON.stringify(next));
      await store.hSet(k.crowd(dayId, round), { [user]: `${pin.x},${pin.y}` });
      const done = next.length === d.clues.length;
      if (done) {
        await store.zAdd(
          k.board(dayId),
          user,
          next.reduce((s, r) => s + r.score, 0),
        );
        await bumpStreak(user, dayId);
      }
      return {
        type: 'guess',
        result,
        crowd: await crowdFor(dayId, round, user),
        done,
      };
    },

    /**
     * Claims the day's one result comment for the player before posting, so
     * two quick taps can't post twice (ADR 0006). False if already taken.
     */
    async claimComment(dayId: string, user: string): Promise<boolean> {
      const key = k.commented(dayId, user);
      const token = `${PENDING}${Date.now()}:${Math.random()}`;
      const stored = await store.setIfAbsent(key, token);
      if (stored === token) return true;
      if (stored !== RELEASED) return false;
      await store.set(key, token);
      return true;
    },

    /** Gives the claim back after a failed post, so the player can try again. */
    async releaseComment(dayId: string, user: string): Promise<void> {
      await store.set(k.commented(dayId, user), RELEASED);
    },

    /** Records the day's daily post; the latest one wins (ADR 0009). */
    async setDailyPost(dayId: string, postId: string): Promise<void> {
      await store.set(k.dailyPost(dayId), postId);
    },

    /** The day's daily post, if the app created one. */
    async dailyPost(dayId: string): Promise<string | undefined> {
      return await store.get(k.dailyPost(dayId));
    },

    async markCommented(
      dayId: string,
      user: string,
      commentId: string,
    ): Promise<void> {
      await store.set(k.commented(dayId, user), commentId);
    },

    async result(dayId: string, user: string): Promise<ResultResponse> {
      const d = await ensureDay(dayId);
      const results = await getResults(dayId, user);
      if (results.length < d.clues.length) {
        throw new GameError(
          'not_finished',
          'Finish all rounds to see your result.',
        );
      }
      const [rankAsc, players, comment] = await Promise.all([
        store.zRank(k.board(dayId), user),
        store.zCard(k.board(dayId)),
        store.get(k.commented(dayId, user)),
      ]);
      return {
        type: 'result',
        dayId,
        total: results.reduce((s, r) => s + r.score, 0),
        maxTotal: MAX_DAY_SCORE,
        rank: rankAsc === undefined ? players : players - rankAsc,
        players,
        streak: await getStreak(user),
        results,
        commented: isPosted(comment),
      };
    },
  };
};
