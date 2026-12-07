import './index.css';

import { requestExpandedMode } from '@devvit/web/client';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { dayIdFor } from '../shared/day';
import { SPLASH_LINE } from '../shared/onboarding';

/** Inline view in the feed. Keep it light: no map, no API call. */
export const Splash = () => (
  <div className="screen center">
    <h1>r/wheredaily</h1>
    <p className="muted">{dayIdFor(new Date())} · 5 posts, 5 pins</p>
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
