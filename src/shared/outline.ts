import type { Point } from './api';

/** Distance from p to the segment a–b. */
const segDist = (p: Point, a: Point, b: Point): number => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t =
    len2 === 0
      ? 0
      : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
};

/** Ramer–Douglas–Peucker on an open polyline; keeps both ends. */
const simplifyLine = (pts: Point[], eps: number): Point[] => {
  if (pts.length < 3) return pts;
  const a = pts[0]!;
  const b = pts[pts.length - 1]!;
  let far = 0;
  let at = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = segDist(pts[i]!, a, b);
    if (d > far) {
      far = d;
      at = i;
    }
  }
  if (far <= eps) return [a, b];
  const left = simplifyLine(pts.slice(0, at + 1), eps);
  return [...left.slice(0, -1), ...simplifyLine(pts.slice(at), eps)];
};

/**
 * Simplifies a closed ring so no dropped point is more than `eps` from the
 * outline. Splits at the point farthest from the first so both halves keep a
 * corner; a ring never drops below 3 points.
 */
export const simplifyRing = (ring: Point[], eps: number): Point[] => {
  if (ring.length <= 3) return ring;
  const first = ring[0]!;
  let at = 0;
  let far = -1;
  ring.forEach((p, i) => {
    const d = Math.hypot(p.x - first.x, p.y - first.y);
    if (d > far) {
      far = d;
      at = i;
    }
  });
  const a = simplifyLine(ring.slice(0, at + 1), eps);
  const b = simplifyLine([...ring.slice(at), first], eps);
  const out = [...a.slice(0, -1), ...b.slice(0, -1)];
  return out.length >= 3 ? out : ring.slice(0, 3);
};

/** Numbers joined the short way SVG allows: a minus sign also separates. */
const nums = (xs: number[]): string =>
  xs.reduce((s, n, i) => s + (i > 0 && n >= 0 ? ' ' : '') + String(n), '');

/**
 * A compact SVG path: integer coordinates, each ring an absolute move then
 * relative lines, repeated points dropped. Deltas are taken between rounded
 * points, so rounding never accumulates. A ring that rounds to fewer than
 * three distinct points (a speck) is left out: it would draw nothing, and a
 * bare `l` would break the rest of the path.
 */
export const compactPath = (rings: Point[][]): string =>
  rings
    .map((ring) => {
      const pts = ring.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) }));
      const first = pts[0];
      if (!first) return '';
      const deltas: number[] = [];
      let prev = first;
      for (const p of pts.slice(1)) {
        if (p.x === prev.x && p.y === prev.y) continue;
        deltas.push(p.x - prev.x, p.y - prev.y);
        prev = p;
      }
      if (deltas.length < 4) return '';
      return `M${nums([first.x, first.y])}l${nums(deltas)}z`;
    })
    .join('');
