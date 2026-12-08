import './index.css';

import { requestExpandedMode } from '@devvit/web/client';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { SPLASH_LINE } from '../shared/onboarding';
import { Pin, PinGradients } from './components/Pin';
import { SPLASH_CONTINENTS, SPLASH_PIN, SPLASH_VIEWBOX } from './splash-map';

/** Today's UTC date, the day the map belongs to: "Tuesday 8 December". */
const todayLabel = (now: Date): string =>
  now.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });

/** Pin size in map units: about 45 px tall at the splash's usual width. */
const PIN = 4.5;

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
      <defs>
        <PinGradients />
      </defs>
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
      <Pin at={{ x, y }} u={PIN} tone="truth" />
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
