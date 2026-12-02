import { MAP_H, MAP_W } from './constants';
import type { Point } from './api';

/** The visible part of the map: top-left corner in map units and zoom (1 = whole map). */
export type Camera = { x: number; y: number; k: number };

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 6;
/** Sub labels appear from this zoom; region names are always shown. */
export const SUB_LABEL_ZOOM = 1.8;

export const WHOLE_MAP: Camera = { x: 0, y: 0, k: 1 };

const clampNum = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

/** Keeps zoom in range and the view inside the map. */
export const clampCamera = (c: Camera): Camera => {
  const k = clampNum(c.k, MIN_ZOOM, MAX_ZOOM);
  return {
    k,
    x: clampNum(c.x, 0, MAP_W - MAP_W / k),
    y: clampNum(c.y, 0, MAP_H - MAP_H / k),
  };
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

export const showSubLabels = (c: Camera): boolean => c.k >= SUB_LABEL_ZOOM;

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
