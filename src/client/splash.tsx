import './index.css';

import { requestExpandedMode } from '@devvit/web/client';
import { StrictMode, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { SPLASH_LINE } from '../shared/onboarding';
import { Pin, PinGradients } from './components/Pin';
import { countryFill } from './shade';
import {
  SPLASH_CONTINENTS,
  SPLASH_COUNTRIES,
  SPLASH_HOPS,
  SPLASH_PIN,
  SPLASH_VIEWBOX,
} from './splash-map';

/** Today's UTC date, the day the map belongs to: "Tuesday 8 December". */
const todayLabel = (now: Date): string =>
  now.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });

// The game's sea grid (AtlasMap), a little bigger for the small splash.
const HEX = 22;
const HEX_H = (HEX * Math.sqrt(3)) / 2;
const HEX_TILE = `M0 ${HEX_H}L${HEX / 2} 0H${1.5 * HEX}L${2 * HEX} ${HEX_H}L${1.5 * HEX} ${2 * HEX_H}H${HEX / 2}ZM${2 * HEX} ${HEX_H}H${3 * HEX}`;

/** Pin size in map units: about 55 px tall at the splash's usual width. */
const PIN = 6;

/** How far the pin lifts between two spots, in map units. */
const LIFT = 40;

/**
 * A small atlas drawn from pre-built outlines (scripts/build-splash-map.ts),
 * so the feed shows a game without loading the map or calling the API. It
 * plays the game in a loop, CSS only: the continents pop in, the pin tries
 * two continents, then lands with a ripple and a score. Without motion it is
 * a still picture of the landed pin. It shrinks to whatever height the post
 * leaves.
 */
const SplashMap = () => {
  const { x, y } = SPLASH_PIN;
  const head = y - 26 * PIN;
  // The country the pin lands on lights up like the right answer in the game.
  const hit = SPLASH_COUNTRIES.find((c) => c.sub === SPLASH_PIN.sub);
  // The hunt keyframes in index.css read the path from these properties:
  // each spot the pin tries, and the top of each arc between them.
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const at = (p: { x: number; y: number }, lift = 0) =>
      `translate(${p.x - x}px, ${p.y - y - lift}px)`;
    const mid = (a: { x: number; y: number }, b: { x: number; y: number }) =>
      at({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, LIFT);
    const [one = SPLASH_PIN, two = SPLASH_PIN] = SPLASH_HOPS;
    const set = (k: string, v: string) => ref.current?.style.setProperty(k, v);
    set('--hop-1', at(one));
    set('--arc-1', mid(one, two));
    set('--hop-2', at(two));
    set('--arc-2', mid(two, SPLASH_PIN));
  }, [x, y]);
  return (
    <svg
      ref={ref}
      className="splash-map"
      viewBox={SPLASH_VIEWBOX}
      // Fill the frame edge to edge (no empty sea bands); the hops stay mid-map.
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <PinGradients />
        <pattern
          id="splash-hex"
          patternUnits="userSpaceOnUse"
          width={3 * HEX}
          height={2 * HEX_H}
        >
          <path className="sea-hex" d={HEX_TILE} />
        </pattern>
      </defs>
      <rect className="sea splash-sea" x="-500" y="-500" width="2000" height="1700" />
      {/* The game's map, drawn the same way: coast, shaded countries with
          white borders, shoreline. Names would only crowd it at feed size. Each
          continent pops in. */}
      {SPLASH_CONTINENTS.map(({ id, d }, i) => (
        <g
          key={id}
          className="splash-tile"
          style={{ animationDelay: `${0.05 * i}s` }}
        >
          <path className="splash-tile-shadow" d={d} />
          <path className="coast" d={d} />
          {SPLASH_COUNTRIES.filter((c) => c.region === id).map((c) => (
            <path
              key={c.sub}
              className="country"
              d={c.d}
              style={{ fill: countryFill(c.region, c.shade) }}
            />
          ))}
          <path className="shore" d={d} />
        </g>
      ))}
      {hit && <path className="country-truth splash-hit" d={hit.d} />}
      <circle className="splash-ripple" cx={x} cy={y} r={70} />
      <g className="splash-hunt">
        <Pin at={{ x, y }} u={PIN} tone="truth" />
      </g>
      <g className="splash-score">
        {/* Beside the pin's head, not above it, so a short feed frame keeps it. */}
        <rect x={x + 40} y={head - 10} width={280} height={84} rx={42} />
        <text x={x + 180} y={head + 50} textAnchor="middle">
          +5,000
        </text>
      </g>
    </svg>
  );
};

/** Inline view in the feed. Keep it light: no full map, no API call. */
export const Splash = () => (
  <div className="screen center splash">
    <SplashMap />
    <h1>Where Daily</h1>
    <p className="on-sky small">{SPLASH_LINE}</p>
    <p className="on-sky tiny">{todayLabel(new Date())}</p>
    <button onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}>
      Play today’s map
    </button>
  </div>
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>,
);
