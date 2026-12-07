import { centreOf, easeInOut } from './camera';
import type { Camera } from './camera';
import { MAP_W } from './constants';

/**
 * The reveal after Lock pin, as a pure timeline: the map flies to the true
 * sub while the line to it draws, the true location appears on arrival, then
 * the crowd fades in. AtlasMap samples it once per animation frame.
 */
export type RevealFrame = {
  fly: number; // eased flight progress, 0..1 (camera and line)
  truth: number; // true location and its label, 0..1
  crowd: number; // crowd heatmap opacity, 0..1
  done: boolean;
};

export const REVEAL_START: RevealFrame = {
  fly: 0,
  truth: 0,
  crowd: 0,
  done: false,
};
export const REVEAL_END: RevealFrame = {
  fly: 1,
  truth: 1,
  crowd: 1,
  done: true,
};

export const FLY_MIN_MS = 700;
export const FLY_MAX_MS = 1400;
export const TRUTH_IN_MS = 250;
export const CROWD_DELAY_MS = 200;
export const CROWD_FADE_MS = 700;

/** Flight time: longer trips and bigger zoom changes take longer, within bounds. */
export const flightMs = (from: Camera, to: Camera): number => {
  const a = centreOf(from);
  const b = centreOf(to);
  const trip = Math.hypot(b.x - a.x, b.y - a.y) / MAP_W; // in map widths
  const zoom = Math.abs(Math.log(to.k / from.k));
  const t = Math.min(1, trip + zoom / 3);
  return Math.round(FLY_MIN_MS + (FLY_MAX_MS - FLY_MIN_MS) * t);
};

export const revealTotalMs = (flyMs: number): number =>
  flyMs + TRUTH_IN_MS + CROWD_DELAY_MS + CROWD_FADE_MS;

const part = (ms: number, start: number, length: number) =>
  Math.min(1, Math.max(0, (ms - start) / length));

/** The reveal `ms` after it started. With reduced motion it is the end state at once. */
export const revealFrame = (
  ms: number,
  flyMs: number,
  reducedMotion: boolean,
): RevealFrame => {
  if (reducedMotion || ms >= revealTotalMs(flyMs)) return REVEAL_END;
  return {
    fly: easeInOut(part(ms, 0, flyMs)),
    truth: part(ms, flyMs, TRUTH_IN_MS),
    crowd: part(ms, flyMs + TRUTH_IN_MS + CROWD_DELAY_MS, CROWD_FADE_MS),
    done: false,
  };
};
