import './index.css';

import { requestExpandedMode } from '@devvit/web/client';
import { StrictMode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { SplashResponse } from '../shared/api';
import { MAX_ROUND_SCORE } from '../shared/constants';
import { countdown, dayIdFor, msToNextDay } from '../shared/day';
import { dayNumber } from '../shared/post-title';
import { api } from './api';
import { SPLASH_LINES } from '../shared/onboarding';
import type { Box } from '../shared/labels';
import { splashScene } from '../shared/splash';
import { ContinentNames, SeaPattern } from './components/MapArt';
import { Pin, PinGradients } from './components/Pin';
import { CONTINENTS, COUNTRIES, PATH_OF } from './map-data';

/** Today's UTC date, the day the map belongs to: "Tue 8 Dec". */
const todayLabel = (now: Date): string =>
  now.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

const SCENE = splashScene();
const { view: VIEW, pin: PIN_AT, hops: HOPS } = SCENE;
const HIT = PATH_OF.get(PIN_AT.sub);
const SCORE = `+${MAX_ROUND_SCORE.toLocaleString('en-US')}`;

// Sizes on screen, the same on every device (the map itself zooms to fill
// whatever frame the feed gives it).
/** The pin, tip to top, in screen pixels. */
const PIN_PX = 44;
/** The pin's height in its own units (Pin.tsx: tip to the top of the head). */
const PIN_UNITS = 31.5;
/** The score badge's height in screen pixels. */
const BADGE_PX = 26;
/** How far the pin lifts between two spots, in screen pixels. */
const LIFT_PX = 28;
/** The ripple's radius when it starts to grow, in screen pixels. */
const RIPPLE_PX = 26;

/** Screen pixels per map unit for a frame: the map fills it ("slice"). */
const scaleFor = (w: number, h: number): number =>
  Math.max(w / VIEW.w, h / VIEW.h) || 0.4;

/**
 * The game's own map (MapArt: same outlines, colours, sea and continent
 * names; no country names at feed size), so the feed shows the game without
 * calling the API. It plays the game in a loop, CSS only: the continents pop
 * in, the pin tries two continents, then lands with a ripple and a score.
 * Without motion it is a still picture of the landed pin. It fills whatever
 * height the post leaves; the pin and badge keep one size on screen.
 */
const SplashMap = () => {
  const ref = useRef<SVGSVGElement>(null);
  const [frame, setFrame] = useState(() => ({
    w: window.innerWidth,
    h: window.innerHeight * 0.55,
  }));
  // Before the first paint, so the still (reduced-motion) picture never
  // flashes at a guessed size. clientWidth/Height leave out the frame border,
  // which the map does not fill.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setFrame({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const ppu = scaleFor(frame.w, frame.h);
  const u = 1 / ppu; // one screen pixel in map units
  const pinU = (PIN_PX / PIN_UNITS) * u;
  const { x, y } = PIN_AT;
  const ballY = y - 21 * pinU; // the middle of the pin's head
  const badgeH = BADGE_PX * u;
  const badgeW = badgeH * 3.3;
  const badgeX = x + 8 * pinU;
  const lift = LIFT_PX * u;
  // What the frame shows of the map ("slice" crops the longer side), less a
  // small inset, and where the landed pin and its badge sit.
  const seenW = frame.w * u;
  const seenH = frame.h * u;
  const inset = 4 * u;
  const seen = {
    x0: VIEW.x + (VIEW.w - seenW) / 2 + inset,
    y0: VIEW.y + (VIEW.h - seenH) / 2 + inset,
    x1: VIEW.x + (VIEW.w + seenW) / 2 - inset,
    y1: VIEW.y + (VIEW.h + seenH) / 2 - inset,
  };
  const marks = {
    x0: x - 12 * pinU,
    y0: y - PIN_UNITS * pinU - 4 * u,
    x1: badgeX + badgeW + 4 * u,
    y1: y + 4 * u,
  };
  /** A name shows only if the frame shows all of it and the pin leaves it clear. */
  const keep = (b: Box) =>
    b.x0 >= seen.x0 &&
    b.y0 >= seen.y0 &&
    b.x1 <= seen.x1 &&
    b.y1 <= seen.y1 &&
    (b.x1 < marks.x0 || b.x0 > marks.x1 || b.y1 < marks.y0 || b.y0 > marks.y1);

  // The hunt keyframes in index.css read the path from these properties:
  // each spot the pin tries, and the top of each arc between them.
  useEffect(() => {
    const at = (p: { x: number; y: number }, up = 0) =>
      `translate(${p.x - x}px, ${p.y - y - up}px)`;
    const mid = (a: { x: number; y: number }, b: { x: number; y: number }) =>
      at({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, lift);
    const [one = PIN_AT, two = PIN_AT] = HOPS;
    const set = (k: string, v: string) => ref.current?.style.setProperty(k, v);
    set('--hop-1', at(one));
    set('--arc-1', mid(one, two));
    set('--hop-2', at(two));
    set('--arc-2', mid(two, PIN_AT));
    // The drop-in and the badge's exit, in screen pixels like the rest.
    set('--drop', `${-90 * u}px`);
    set('--slide', `${16 * u}px`);
  }, [x, y, lift, u]);

  return (
    <svg
      ref={ref}
      className="splash-map"
      viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`}
      // Fill the frame edge to edge (no empty sea bands); the hops stay mid-map.
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <PinGradients />
        <SeaPattern />
      </defs>
      <rect
        className="sea"
        x={VIEW.x - VIEW.w}
        y={VIEW.y - VIEW.h}
        width={3 * VIEW.w}
        height={3 * VIEW.h}
      />
      {/* Each continent pops in: coast, shaded countries, shoreline, as in the game. */}
      {CONTINENTS.map(({ r, d }, i) => (
        <g
          key={r.id}
          className="splash-tile"
          style={{ animationDelay: `${0.05 * i}s` }}
        >
          <path className="coast" d={d} />
          {COUNTRIES.filter(({ s }) => s.region === r.id).map(
            ({ s, d: cd, fill }) => (
              <path key={s.sub} className="country" d={cd} style={{ fill }} />
            ),
          )}
          <path className="shore" d={d} />
        </g>
      ))}
      {HIT && <path className="country-truth splash-hit" d={HIT} />}
      <g className="splash-names">
        <ContinentNames k={1} ppu={ppu} keep={keep} />
      </g>
      <circle className="splash-ripple" cx={x} cy={y} r={RIPPLE_PX * u} />
      <g className="splash-hunt">
        <Pin at={{ x, y }} u={pinU} tone="truth" />
      </g>
      <g className="splash-score">
        {/* Beside the pin's head, not above it, so a short feed frame keeps it. */}
        <rect
          x={badgeX}
          y={ballY - badgeH / 2}
          width={badgeW}
          height={badgeH}
          rx={badgeH / 2}
        />
        <text
          x={badgeX + badgeW / 2}
          y={ballY}
          fontSize={badgeH * 0.62}
          textAnchor="middle"
          dominantBaseline="central"
        >
          {SCORE}
        </text>
      </g>
    </svg>
  );
};

/** Inline view in the feed. Keep it light: one small read-only call (ADR 0010). */
export const Splash = () => {
  const [stats, setStats] = useState<SplashResponse | null>(null);
  useEffect(() => {
    // Extra, never required: if it fails the splash just shows less (ADR 0010).
    api.splash().then(setStats, () => setStats(null));
  }, []);
  const today = new Date();
  // Once the countdown passes, today's score belongs to yesterday: back to play.
  const [rolled, setRolled] = useState(false);
  const total = rolled ? null : (stats?.me.total ?? null);
  const streak = stats?.me.streak ?? 0;
  // The server's day, so the number matches the post title whatever the clock says.
  const number = rolled
    ? dayNumber(dayIdFor(new Date()))
    : (stats?.dayNumber ?? dayNumber(dayIdFor(today)));
  return (
    <div className="screen center splash">
      <SplashMap />
      {/* One line of pills; any that don't fit wrap out of sight. */}
      <div className="splash-pills">
        <span className="splash-pill day">
          Daily #{number} · {todayLabel(rolled ? new Date() : today)}
        </span>
        {stats && (
          <span className="splash-pill">
            {stats.players === 0
              ? 'Be the first today'
              : `${stats.players.toLocaleString('en-US')} played today`}
          </span>
        )}
        {streak > 0 && (
          <span className="splash-pill streak">
            <span className="streak-hex" aria-hidden="true" />
            {streak}-day streak
          </span>
        )}
      </div>
      <h1>Where Daily</h1>
      {total === null ? (
        <p className="on-sky small splash-lines">
          {SPLASH_LINES.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </p>
      ) : (
        <p className="on-sky small">
          You scored <strong>{total.toLocaleString('en-US')}</strong> today.{' '}
          <NextMapIn onReady={() => setRolled(true)} />
        </p>
      )}
      <button onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}>
        {total === null ? 'Play today’s map' : 'See your result'}
      </button>
    </div>
  );
};

/** "Next map in 5:12:09", ticking; tells the splash once the new map is out. */
const NextMapIn = ({ onReady }: { onReady: () => void }) => {
  const [deadline] = useState(() => Date.now() + msToNextDay(new Date()));
  const [now, setNow] = useState(() => Date.now());
  const ready = deadline <= now;
  useEffect(() => {
    if (ready) {
      onReady();
      return;
    }
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [ready, onReady]);
  return ready ? null : (
    <>
      Next map in <strong>{countdown(deadline - now)}</strong>.
    </>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>,
);
