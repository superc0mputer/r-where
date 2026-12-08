import './index.css';

import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { navigateTo } from '@devvit/web/client';
import type {
  CrowdView,
  DayResponse,
  GuessResult,
  Point,
  ResultResponse,
} from '../shared/api';
import { countryAt } from '../shared/atlas';
import { MAX_ROUND_SCORE } from '../shared/constants';
import { bandFor } from '../shared/share';
import { FIRST_PIN_HINT, showFirstPinHint } from '../shared/onboarding';
import { api, ApiError } from './api';
import { crowdLine, isFirstPlayer } from '../shared/crowd';
import { AtlasMap } from './components/AtlasMap';
import { ResultCard } from './components/ResultCard';
import { EmptyCrowd, ErrorState, Loading } from './components/States';

type View =
  | { kind: 'loading' }
  | { kind: 'error'; message: string; firstLoad?: boolean }
  | {
      kind: 'play';
      day: DayResponse;
      round: number;
      pin: Point | null;
      busy: boolean;
    }
  | {
      kind: 'reveal';
      day: DayResponse;
      round: number;
      result: GuessResult;
      crowd: CrowdView;
      done: boolean;
    }
  | { kind: 'done'; day: DayResponse; result: ResultResponse };

/** Names the country under your pin, so you know what you are locking in. */
const PinnedIn = ({ pin }: { pin: Point }) => {
  const sub = countryAt(pin)?.sub;
  return sub ? (
    <>
      Pinned in <strong className="picked">r/{sub}</strong>
    </>
  ) : (
    <>Pinned at sea</>
  );
};

const fmt = (n: number) => n.toLocaleString('en-US');

/** A Reddit permalink ("/r/…/comments/…") as a full post URL. */
const postUrl = (permalink: string): string =>
  permalink.startsWith('http') ? permalink : `https://www.reddit.com${permalink}`;

/** One hexagon per round: played rounds take their score's band, the current
 * one pulses, the rest wait. */
const RoundPips = ({
  total,
  round,
  played,
}: {
  total: number;
  round: number;
  played: GuessResult[];
}) => (
  <ol className="pips" aria-label={`Round ${round + 1} of ${total}`}>
    {Array.from({ length: total }, (_, i) => {
      const done = played.find((g) => g.round === i);
      const cls = done ? bandFor(done.score) : i === round ? 'now' : '';
      return <li key={i} className={`pip ${cls}`} />;
    })}
  </ol>
);
const msg = (e: unknown) =>
  e instanceof ApiError || e instanceof Error
    ? e.message
    : 'Something went wrong.';

const fetchView = async (): Promise<View> => {
  try {
    const day = await api.day();
    const played = day.me.results.length;
    if (played >= day.rounds.length)
      return { kind: 'done', day, result: await api.result(day.dayId) };
    return { kind: 'play', day, round: played, pin: null, busy: false };
  } catch (e) {
    return { kind: 'error', message: msg(e), firstLoad: true };
  }
};

export const App = () => {
  const [view, setView] = useState<View>({ kind: 'loading' });

  const retry = () => {
    setView({ kind: 'loading' });
    void fetchView().then(setView);
  };

  useEffect(() => {
    let live = true;
    void fetchView().then((v) => live && setView(v));
    return () => {
      live = false;
    };
  }, []);

  if (view.kind === 'loading')
    return <Loading label="Loading today’s map…" />;
  if (view.kind === 'error')
    return (
      <ErrorState
        title={
          view.kind === 'error' && view.firstLoad
            ? 'The map didn’t load'
            : undefined
        }
        message={view.message}
        onRetry={retry}
      />
    );

  if (view.kind === 'done') return <ResultCard result={view.result} />;

  const { day, round } = view;
  const revealed = view.kind === 'reveal' ? view.result : null;
  const clue = day.rounds[round];
  if (!clue) return <ErrorState message={`Missing round ${round + 1}.`} />;

  const lockPin = async () => {
    if (view.kind !== 'play' || !view.pin) return;
    setView({ ...view, busy: true });
    try {
      const res = await api.guess({ dayId: day.dayId, round, ...view.pin });
      setView({
        kind: 'reveal',
        // Keep the day's own results current, so the round pips colour in.
        day: {
          ...day,
          me: { ...day.me, results: [...day.me.results, res.result] },
        },
        round,
        result: res.result,
        crowd: res.crowd,
        done: res.done,
      });
    } catch (e) {
      setView({ kind: 'error', message: msg(e) });
    }
  };

  const next = async () => {
    if (view.kind !== 'reveal') return;
    if (view.done) {
      try {
        setView({ kind: 'done', day, result: await api.result(day.dayId) });
      } catch (e) {
        setView({ kind: 'error', message: msg(e) });
      }
    } else {
      setView({ kind: 'play', day, round: round + 1, pin: null, busy: false });
    }
  };

  return (
    <div className="screen">
      <div className="hud">
        <span className="wordmark">r/wheredaily</span>
        <RoundPips
          total={day.rounds.length}
          round={round}
          played={day.me.results}
        />
      </div>
      <div className="card">
        {/* Like a Reddit post with its community hidden. Fixed mask: it never
            hints at the name's length. */}
        <div className="post-head">
          <span className="post-avatar" aria-hidden="true">
            {revealed ? 'r/' : '?'}
          </span>
          {revealed ? (
            <span className="post-sub revealed">r/{revealed.truth.sub}</span>
          ) : (
            <span className="post-sub" role="img" aria-label="Community hidden">
              r/ ? ? ?
            </span>
          )}
          {!revealed && <span>{day.dayId}</span>}
          {clue.mode === 'fake' && <span className="chip">Sample clue</span>}
          {/* After the guess: the real post on Reddit (ADR 0008). */}
          {revealed?.permalink && (
            <button
              className="post-open"
              onClick={() => navigateTo(postUrl(revealed.permalink ?? ''))}
            >
              Open post
              <svg viewBox="0 0 8 12" aria-hidden="true">
                <path d="M2 2l4 4-4 4" />
              </svg>
            </button>
          )}
        </div>
        <div className="clue-title">{clue.title}</div>
        {clue.body && <div className="clue-body">{clue.body}</div>}
      </div>
      <div className="map-wrap">
        {view.kind === 'play' &&
          showFirstPinHint(day.me.results.length, round, view.pin !== null) && (
            <div className="hint" role="status">
              {FIRST_PIN_HINT}
            </div>
          )}
        {/* On the map, not under it: the action row keeps one height all round. */}
        {view.kind === 'reveal' && (
          <div className="hint" role="status">
            {isFirstPlayer(view.crowd.n) ? (
              <EmptyCrowd />
            ) : (
              crowdLine(view.crowd.n)
            )}
          </div>
        )}
        <AtlasMap
          key={round}
          pin={view.kind === 'play' ? view.pin : null}
          reveal={view.kind === 'reveal' ? view.result : null}
          crowd={view.kind === 'reveal' ? view.crowd : null}
          onPin={(p) => view.kind === 'play' && setView({ ...view, pin: p })}
        />
      </div>
      {view.kind === 'play' ? (
        <div className="actions">
          {view.pin ? (
            // Each line clips rather than wraps, so a long sub on a narrow
            // phone can't grow the row and shrink the map mid-round.
            <span className="small muted pin-status" role="status">
              <span className="line">
                <PinnedIn pin={view.pin} />
              </span>
              <span className="line">Tap again to move it.</span>
            </span>
          ) : (
            <span />
          )}
          <button
            disabled={!view.pin || view.busy}
            onClick={() => void lockPin()}
          >
            {view.busy ? 'Placing…' : 'Lock pin'}
          </button>
        </div>
      ) : (
        <div className="actions">
          <div className="score round-score" role="status">
            <span
              key={round}
              className={`pip ${bandFor(view.result.score)}`}
              aria-hidden="true"
            />
            <span>
              {fmt(view.result.score)}{' '}
              <span className="of">/ {fmt(MAX_ROUND_SCORE)}</span>
            </span>
          </div>
          <button onClick={() => void next()}>
            {view.done ? 'See result' : 'Next post'}
          </button>
        </div>
      )}
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
