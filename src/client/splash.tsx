import './index.css';

import { requestExpandedMode } from '@devvit/web/client';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { dayIdFor } from '../shared/day';
import { SPLASH_LINE } from '../shared/onboarding';
import { SPLASH_CONTINENTS, SPLASH_PIN, SPLASH_VIEWBOX } from './splash-map';

/** Pin size in map units: about 30 px tall at the splash's usual width. */
const PIN = 3;

/**
 * A small static atlas with one pin, drawn from pre-built outlines
 * (scripts/build-splash-map.ts), so the feed shows a game without loading the
 * map or calling the API. It shrinks to whatever height the post leaves.
 */
const SplashMap = () => {
  const { x, y } = SPLASH_PIN;
  return (
    <svg
      className="splash-map"
      viewBox={SPLASH_VIEWBOX}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      {SPLASH_CONTINENTS.map(({ id, d }) => (
        <path key={`c-${id}`} className="coast" d={d} />
      ))}
      {SPLASH_CONTINENTS.map(({ id, d }) => (
        <path
          key={id}
          className="splash-land"
          d={d}
          style={{
            fill: `color-mix(in oklab, var(--hue-${id}) 55%, var(--land))`,
          }}
        />
      ))}
      <g className="splash-pin">
        <path
          d={`M${x} ${y}l${-9 * PIN} ${-15 * PIN}a${10.5 * PIN} ${10.5 * PIN} 0 1 1 ${18 * PIN} 0z`}
        />
        <circle cx={x} cy={y - 21 * PIN} r={3.5 * PIN} />
      </g>
    </svg>
  );
};

/** Inline view in the feed. Keep it light: no full map, no API call. */
export const Splash = () => (
  <div className="screen center splash">
    <SplashMap />
    <h1>r/wheredaily</h1>
    <p className="muted small">{dayIdFor(new Date())} · 5 posts, 5 pins</p>
    <p className="small">{SPLASH_LINE}</p>
    <button onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}>
      Unfold today’s map
    </button>
  </div>
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>,
);
