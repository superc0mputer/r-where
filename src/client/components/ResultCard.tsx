import { useEffect, useState } from 'react';
import { navigateTo, showToast } from '@devvit/web/client';
import type { ResultResponse } from '../../shared/api';
import {
  COMMENT_FAILED,
  commentRefused,
  headlineFor,
  inOrder,
  roundShare,
  streakLine,
  subUrl,
} from '../../shared/result';
import type { CommentState } from '../../shared/result';
import { bandFor } from '../../shared/share';
import { countdown, msToNextDay } from '../../shared/day';
import { api, ApiError } from '../api';
import { Pin, PinGradients } from './Pin';

const fmt = (n: number) => n.toLocaleString('en-US');

const buttonLabel = (c: CommentState): string =>
  c.kind === 'posting'
    ? 'Posting…'
    : c.kind === 'posted'
      ? 'Posted'
      : c.kind === 'failed' && c.retry
        ? 'Try again'
        : 'Comment my result';

/** A live countdown to the next map (00:00 UTC). */
const NextMap = () => {
  // Fixed once: after midnight the card says a new map is ready instead of wrapping to 24:00:00.
  const [deadline] = useState(() => Date.now() + msToNextDay(new Date()));
  const [now, setNow] = useState(() => Date.now());
  const left = deadline - now;
  const ready = left <= 0;
  useEffect(() => {
    if (ready) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [ready]);
  if (ready) {
    return (
      <p className="small muted next-map" role="status">
        A new map is ready. Reopen the post to play.
      </p>
    );
  }
  return (
    <p className="small muted next-map" role="timer" aria-live="off">
      Next map in <strong>{countdown(left)}</strong>
    </p>
  );
};

/**
 * The end of the day: total, rank and streak, one row per round, then the two
 * Reddit actions. Fits a phone screen without scrolling.
 */
export const ResultCard = ({ result: r }: { result: ResultResponse }) => {
  const [comment, setComment] = useState<CommentState>(
    r.commented ? { kind: 'posted', again: true } : { kind: 'idle' },
  );
  const rounds = inOrder(r.results);

  const post = async () => {
    setComment({ kind: 'posting' });
    try {
      await api.comment({ dayId: r.dayId });
      setComment({ kind: 'posted', again: false });
      showToast({ text: 'Result posted', appearance: 'success' });
    } catch (e) {
      setComment(
        e instanceof ApiError
          ? commentRefused(e.body.code, e.message)
          : COMMENT_FAILED,
      );
    }
  };

  const canPost =
    comment.kind === 'idle' || (comment.kind === 'failed' && comment.retry);

  return (
    <div className="screen result">
      <svg className="result-pin" viewBox="-12 -34 24 36" aria-hidden="true">
        <defs>
          <PinGradients />
        </defs>
        <Pin at={{ x: 0, y: 0 }} u={1} tone="truth" />
      </svg>
      <h1>{headlineFor(r.total, r.maxTotal)}</h1>
      <div className="card score-card">
        <div className="score">
          {fmt(r.total)} <span className="of">/ {fmt(r.maxTotal)}</span>
        </div>
        <div className="meta">
          <span className="badge">
            Rank {r.rank} of {r.players}
          </span>
          <span className="badge streak">{streakLine(r.streak)}</span>
        </div>
      </div>
      <ol className="card strip" aria-label="Your rounds">
        {rounds.map((g) => (
          <li key={g.round}>
            {/* Every row opens its community, so any sub you met can be joined. */}
            <button
              className="strip-row"
              aria-label={`Round ${g.round + 1}: r/${g.truth.sub}, ${fmt(g.score)} points. Open r/${g.truth.sub}`}
              onClick={() => navigateTo(subUrl(g.truth.sub))}
            >
              <span className={`pip ${bandFor(g.score)}`}>{g.round + 1}</span>
              <span className="strip-sub">r/{g.truth.sub}</span>
              <span className="strip-bar" aria-hidden="true">
                <span
                  className={bandFor(g.score)}
                  style={{ width: `${roundShare(g.score) * 100}%` }}
                />
              </span>
              <span className="strip-score">{fmt(g.score)}</span>
              <svg className="strip-go" viewBox="0 0 8 12" aria-hidden="true">
                <path d="M2 2l4 4-4 4" />
              </svg>
            </button>
          </li>
        ))}
      </ol>
      <p className="strip-hint">Tap a community to visit and join it.</p>
      <div className="result-actions">
        <button
          className={comment.kind === 'posted' ? 'done' : undefined}
          disabled={!canPost}
          onClick={() => void post()}
        >
          {buttonLabel(comment)}
        </button>
      </div>
      {/* The button already says Posted; only a failure needs words here. */}
      {comment.kind === 'failed' ? (
        <p className="small error" role="status">
          {comment.message}
        </p>
      ) : (
        <NextMap />
      )}
    </div>
  );
};
