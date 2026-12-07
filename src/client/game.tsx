import './index.css';

import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type {
  CrowdView,
  DayResponse,
  GuessResult,
  Point,
  ResultResponse,
} from '../shared/api';
import { countryAt } from '../shared/atlas';
import { MAX_ROUND_SCORE } from '../shared/constants';
import { FIRST_PIN_HINT, showFirstPinHint } from '../shared/onboarding';
import { api, ApiError } from './api';
import { isFirstPlayer } from '../shared/crowd';
import { AtlasMap } from './components/AtlasMap';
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
    return <Loading label="Unfolding today’s map…" />;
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

  if (view.kind === 'done') {
    const r = view.result;
    return (
      <div className="screen">
        <h1>Today’s map is done</h1>
        <div className="card">
          <div className="score">
            {fmt(r.total)}{' '}
            <span className="muted small">/ {fmt(r.maxTotal)}</span>
          </div>
          <div className="small muted">
            Rank {r.rank} of {r.players} · streak {r.streak}
          </div>
        </div>
        <table className="results">
          <tbody>
            {r.results.map((g) => (
              <tr key={g.round}>
                <td>
                  {g.round + 1}. r/{g.truth.sub}
                </td>
                <td>{fmt(g.score)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="small muted">A new map unfolds at 00:00 UTC.</p>
      </div>
    );
  }

  const { day, round } = view;
  const clue = day.rounds[round];
  if (!clue) return <ErrorState message={`Missing round ${round + 1}.`} />;

  const lockPin = async () => {
    if (view.kind !== 'play' || !view.pin) return;
    setView({ ...view, busy: true });
    try {
      const res = await api.guess({ dayId: day.dayId, round, ...view.pin });
      setView({
        kind: 'reveal',
        day,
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
        <span>
          Round {round + 1} of {day.rounds.length}
        </span>
        <span>{day.dayId}</span>
      </div>
      <div className="card">
        {clue.mode === 'fake' && <span className="chip">Sample clue</span>}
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
        <AtlasMap
          key={`${round}-${view.kind}`}
          pin={view.kind === 'play' ? view.pin : null}
          reveal={view.kind === 'reveal' ? view.result : null}
          crowd={view.kind === 'reveal' ? view.crowd : null}
          onPin={(p) => view.kind === 'play' && setView({ ...view, pin: p })}
        />
      </div>
      {view.kind === 'play' ? (
        <div className="actions">
          {view.pin ? (
            <span className="small muted" role="status">
              <PinnedIn pin={view.pin} />
              <br />
              Tap again to move it.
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
          <div>
            <div className="score">
              {fmt(view.result.score)}{' '}
              <span className="muted small">/ {fmt(MAX_ROUND_SCORE)}</span>
            </div>
            {isFirstPlayer(view.crowd.n) ? (
              <EmptyCrowd />
            ) : (
              <div className="small muted">
                {view.crowd.n} players pinned this one.
              </div>
            )}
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
