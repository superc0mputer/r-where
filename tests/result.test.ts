import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { GuessResult } from '../src/shared/api';
import { MAX_ROUND_SCORE } from '../src/shared/constants';
import {
  COMMENT_FAILED,
  bestRound,
  commentRefused,
  inOrder,
  roundShare,
  streakLine,
  subUrl,
} from '../src/shared/result';

const round = (n: number, sub: string, score: number): GuessResult => ({
  round: n,
  pin: { x: 0, y: 0 },
  truth: { sub, region: 'r', x: 0, y: 0 },
  nearest: sub,
  distance: 0,
  score,
  permalink: null,
});

void test('result card: rounds in play order, best round wins ties early', () => {
  const rs = [round(2, 'c', 4000), round(0, 'a', 4000), round(1, 'b', 900)];
  assert.deepEqual(
    inOrder(rs).map((r) => r.round),
    [0, 1, 2],
  );
  assert.equal(bestRound(rs)?.truth.sub, 'a');
  assert.equal(
    bestRound([round(0, 'a', 10), round(1, 'b', 20)])?.truth.sub,
    'b',
  );
  assert.equal(bestRound([]), undefined);
  assert.equal(rs[0]?.round, 2, 'does not reorder the input');
});

void test('result card: bar share is clamped to 0..1', () => {
  assert.equal(roundShare(0), 0);
  assert.equal(roundShare(MAX_ROUND_SCORE / 2), 0.5);
  assert.equal(roundShare(MAX_ROUND_SCORE * 2), 1);
  assert.equal(roundShare(-5), 0);
});

void test('result card: join link and streak line', () => {
  assert.equal(subUrl('solotravel'), 'https://www.reddit.com/r/solotravel');
  assert.equal(subUrl('a b'), 'https://www.reddit.com/r/a%20b');
  assert.equal(streakLine(1), '1-day streak');
  assert.equal(streakLine(12), '12-day streak');
});

void test('result card: comment refusals map to a button state', () => {
  assert.deepEqual(commentRefused('already_commented', 'x'), {
    kind: 'posted',
    again: true,
  });
  assert.deepEqual(
    commentRefused('not_found', 'Comments only work on Reddit.'),
    {
      kind: 'failed',
      message: 'Comments only work on Reddit.',
      retry: false,
    },
  );
  // A server error is worth a retry, but its raw text ("HTTP 502") is not shown.
  assert.deepEqual(commentRefused('internal', 'HTTP 502'), COMMENT_FAILED);
  assert.equal(COMMENT_FAILED.kind === 'failed' && COMMENT_FAILED.retry, true);
  for (const code of ['bad_request', 'not_finished'] as const) {
    const s = commentRefused(code, 'Expected {dayId}.');
    assert.equal(s.kind, 'failed');
    assert.ok(s.kind === 'failed' && !s.retry && !s.message.includes('{'));
  }
});
