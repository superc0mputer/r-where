import { MAP_H, MAP_W } from './constants';
import type { Point } from './api';

/** The visible part of the map: top-left corner in map units and zoom (1 = whole map). */
export type Camera = { x: number; y: number; k: number };

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 6;

export const WHOLE_MAP: Camera = { x: 0, y: 0, k: 1 };

const clampNum = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

/**
 * Keeps zoom in range and the centre of the view on the map. The map may slide
 * part-way off screen, so a drag always moves it, even at the whole-map view
 * (see settleView for how it returns).
 */
export const clampCamera = (c: Camera): Camera => {
  const k = clampNum(c.k, MIN_ZOOM, MAX_ZOOM);
  const hw = MAP_W / k / 2;
  const hh = MAP_H / k / 2;
  return {
    k,
    x: clampNum(c.x, -hw, MAP_W - hw),
    y: clampNum(c.y, -hh, MAP_H - hh),
  };
};

/** Below this zoom a finished gesture eases back to the whole map. */
export const SETTLE_ZOOM = 1.15;

/**
 * Where the camera should ease to once a gesture ends: the whole map when the
 * player is (nearly) zoomed out but has dragged it off centre, else null.
 */
export const settleView = (c: Camera): Camera | null => {
  if (c.k >= SETTLE_ZOOM) return null;
  const off = Math.abs(c.x) + Math.abs(c.y) + Math.abs(c.k - 1);
  return off > 1e-6 ? WHOLE_MAP : null;
};

/** Frames narrower than this (width/height) are portrait phones. */
export const PORTRAIT = 0.9;

/** The most the opening view zooms in on a tall phone. */
export const HOME_MAX_ZOOM = 2;

/**
 * The opening view for a frame of this width/height. On a tall phone the
 * whole map would sit in a thin band with sea above and below, so it opens
 * zoomed in until the land fills the frame's height, centred on the land;
 * the player swipes sideways to explore and pinches out for the whole map.
 * Square and wide frames (tablets, desktop), and frames where that would
 * barely zoom, get the whole map.
 */
export const homeView = (
  aspect: number,
  land: { x0: number; y0: number; x1: number; y1: number },
): Camera => {
  if (!(aspect > 0) || aspect >= PORTRAIT) return WHOLE_MAP;
  const landH = (land.y1 - land.y0) * 1.08; // a little sea above and below
  const k = clampNum(MAP_W / (aspect * landH), MIN_ZOOM, HOME_MAX_ZOOM);
  if (k < SETTLE_ZOOM) return WHOLE_MAP;
  const cx = (land.x0 + land.x1) / 2;
  const cy = (land.y0 + land.y1) / 2;
  return clampCamera({ k, x: cx - MAP_W / k / 2, y: cy - MAP_H / k / 2 });
};

/** Zooms by `factor` keeping the map point `at` under the same screen spot. */
export const zoomAt = (c: Camera, at: Point, factor: number): Camera => {
  const k = clampNum(c.k * factor, MIN_ZOOM, MAX_ZOOM);
  const s = c.k / k;
  return clampCamera({
    k,
    x: at.x - (at.x - c.x) * s,
    y: at.y - (at.y - c.y) * s,
  });
};

/** Moves the view by a distance in map units. */
export const panBy = (c: Camera, dx: number, dy: number): Camera =>
  clampCamera({ ...c, x: c.x + dx, y: c.y + dy });

export const viewBoxOf = (c: Camera): string =>
  `${c.x} ${c.y} ${MAP_W / c.k} ${MAP_H / c.k}`;

/** Where the SVG sits on screen (from getBoundingClientRect). */
export type Rect = { left: number; top: number; width: number; height: number };

/** Pixels per map unit and the letterbox offset, for preserveAspectRatio="xMidYMid meet". */
const layout = (k: number, r: Rect) => {
  const vw = MAP_W / k;
  const vh = MAP_H / k;
  const s = Math.min(r.width / vw, r.height / vh);
  return { s, ox: (r.width - vw * s) / 2, oy: (r.height - vh * s) / 2 };
};

export const screenToMap = (c: Camera, r: Rect, p: Point): Point => {
  const { s, ox, oy } = layout(c.k, r);
  return {
    x: c.x + (p.x - r.left - ox) / s,
    y: c.y + (p.y - r.top - oy) / s,
  };
};

/** Camera at zoom `k` that puts the map point `anchor` under the screen point `p`. */
export const keepUnder = (
  r: Rect,
  anchor: Point,
  p: Point,
  k: number,
): Camera => {
  const kk = clampNum(k, MIN_ZOOM, MAX_ZOOM);
  const { s, ox, oy } = layout(kk, r);
  return clampCamera({
    k: kk,
    x: anchor.x - (p.x - r.left - ox) / s,
    y: anchor.y - (p.y - r.top - oy) / s,
  });
};

/**
 * One gesture step: the map point that was under `from` ends up under `to`,
 * with the zoom multiplied by `factor`. Drag is factor 1; wheel is from === to;
 * pinch moves the finger midpoint and scales by the finger distance ratio.
 */
export const gestureStep = (
  c: Camera,
  r: Rect,
  from: Point,
  to: Point,
  factor: number,
): Camera => keepUnder(r, screenToMap(c, r, from), to, c.k * factor);

/** Smallest-zoom view (up to 3x) that shows both points with some margin. */
export const fitPoints = (a: Point, b: Point): Camera => {
  const span = Math.max(
    (Math.abs(a.x - b.x) * 1.6) / MAP_W,
    (Math.abs(a.y - b.y) * 1.6) / MAP_H,
  );
  const k = clampNum(span > 0 ? 1 / span : 3, MIN_ZOOM, 3);
  return clampCamera({
    k,
    x: (a.x + b.x) / 2 - MAP_W / k / 2,
    y: (a.y + b.y) / 2 - MAP_H / k / 2,
  });
};

/** Centre of the view in map units. */
export const centreOf = (c: Camera): Point => ({
  x: c.x + MAP_W / c.k / 2,
  y: c.y + MAP_H / c.k / 2,
});

/** Cubic ease in and out; t outside 0..1 is clamped. */
export const easeInOut = (t: number): number => {
  const u = clampNum(t, 0, 1);
  return u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
};

/**
 * The camera part way (t in 0..1, already eased) along a flight from `a` to `b`.
 * The centre moves in a straight line and the zoom in log space. On a long
 * trip the zoom dips out mid-flight so both ends fit, and the player sees
 * where the map is going instead of a blur of land.
 */
export const flyStep = (a: Camera, b: Camera, t: number): Camera => {
  const u = clampNum(t, 0, 1);
  const ca = centreOf(a);
  const cb = centreOf(b);
  const trip = Math.hypot(cb.x - ca.x, cb.y - ca.y);
  const la = Math.log(a.k);
  const lb = Math.log(b.k);
  // Zoom at which the whole trip spans about two thirds of the view width.
  const fitK = trip > 0 ? Math.max(MIN_ZOOM, MAP_W / (trip * 1.5)) : Infinity;
  const dip = Math.max(0, (la + lb) / 2 - Math.log(fitK));
  const k = Math.exp(la + (lb - la) * u - dip * Math.sin(Math.PI * u));
  return clampCamera({
    k,
    x: ca.x + (cb.x - ca.x) * u - MAP_W / k / 2,
    y: ca.y + (cb.y - ca.y) * u - MAP_H / k / 2,
  });
};

/** The reveal never lands wider than this, so the true sub and its label read clearly. */
export const REVEAL_MIN_ZOOM = 2;

/**
 * Where the reveal flight lands: your pin and the truth framed together when
 * that is close enough to read, else centred on the truth (the line then runs
 * off toward your pin; pinch out to see both).
 */
export const revealView = (pin: Point, truth: Point): Camera => {
  const both = fitPoints(pin, truth);
  if (both.k >= REVEAL_MIN_ZOOM) return both;
  const k = REVEAL_MIN_ZOOM;
  return clampCamera({
    k,
    x: truth.x - MAP_W / k / 2,
    y: truth.y - MAP_H / k / 2,
  });
};
