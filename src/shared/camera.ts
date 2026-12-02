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
