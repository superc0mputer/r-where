/** Label sizing for the atlas, pure so it can be tested. Sizes are in map units. */
export type Box = { x0: number; y0: number; x1: number; y1: number };

/** Labels smaller than this on screen are not drawn: below it they can't be read. */
export const MIN_LABEL_PX = 10;
/** Country labels never grow past this on screen. */
export const MAX_LABEL_PX = 14;
/** A country name may run this far past its country's width (overlaps are dropped later). */
const OVERHANG = 1.6;
/** Continent names stay this size on screen while they show. */
export const CONTINENT_PX = 15;

/** Average glyph width as a share of font size for our sans stack. */
const GLYPH = 0.58;

/**
 * Font size for a country label sized to its box (it may overhang the
 * country a little), or null when it would be too small to read at this zoom. `ppu` is screen pixels per map
 * unit at zoom 1; `k` is the camera zoom.
 */
export const countryLabelSize = (
  text: string,
  box: Box,
  ppu: number,
  k: number,
): number | null => {
  const fit = Math.min(
    ((box.x1 - box.x0) * OVERHANG) / (text.length * GLYPH),
    (box.y1 - box.y0) * 0.5,
  );
  const scale = ppu * k;
  if (fit * scale < MIN_LABEL_PX) return null;
  return Math.min(fit, MAX_LABEL_PX / scale);
};

/** Continent names fade out as you zoom into countries: gone at 1.5x, where country names take over. */
export const continentOpacity = (k: number): number =>
  k <= 1.2 ? 1 : k >= 1.5 ? 0 : (1.5 - k) / 0.3;

/**
 * One level of names at a time: continent names until they have faded out,
 * then country names (those that fit). A
 * mix of both reads as if some communities were missing (#52).
 */
export const showsContinentNames = (k: number): boolean =>
  continentOpacity(k) > 0;

/** Continent names never shrink below this on screen. */
export const CONTINENT_MIN_PX = 10;

/** Splits a name at the space nearest its middle. */
const twoLines = (text: string): string[] => {
  const spaces = [...text.matchAll(/ /g)].map((m) => m.index);
  if (spaces.length === 0) return [text];
  const mid = text.length / 2;
  const at = spaces.reduce((a, b) =>
    Math.abs(b - mid) < Math.abs(a - mid) ? b : a,
  );
  return [text.slice(0, at), text.slice(at + 1)];
};

export type ContinentLabel = { size: number; lines: string[] };

/**
 * Continent name in map units: CONTINENT_PX on screen, shrunk (down to
 * CONTINENT_MIN_PX) or wrapped onto two lines so it spans no more than its
 * own land: then no two continent names overlap, and every one can show.
 */
export const continentLabel = (
  text: string,
  box: Box,
  ppu: number,
  k: number,
  /** Where the name is centred; it must stay inside the land on both sides. */
  at = (box.x0 + box.x1) / 2,
): ContinentLabel => {
  const scale = ppu * k;
  // Within its own land, so continent names never overlap and all of them show.
  const room = 2 * Math.min(at - box.x0, box.x1 - at) * scale;
  const pxFor = (lines: string[]) =>
    room / (Math.max(...lines.map((l) => l.length)) * GLYPH);
  const one = [text];
  const two = twoLines(text);
  const lines = pxFor(one) >= CONTINENT_PX || two.length === 1 ? one : two;
  const px = Math.max(CONTINENT_MIN_PX, Math.min(CONTINENT_PX, pxFor(lines)));
  return { size: px / scale, lines };
};

/** Half the width of a label in map units, to keep it on the map. */
export const labelHalfWidth = (lines: string[], size: number): number =>
  (Math.max(...lines.map((l) => l.length)) * GLYPH * size) / 2;

export type LabelBox = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
};

/**
 * Greedy label placement: keeps labels in the given (priority) order and
 * drops any that would overlap one already kept. Boxes are centred on x/y.
 */
export const placeLabels = (boxes: LabelBox[], pad = 0): Set<string> => {
  const kept: LabelBox[] = [];
  for (const b of boxes) {
    const hit = kept.some(
      (k) =>
        Math.abs(k.x - b.x) * 2 < k.w + b.w + pad * 2 &&
        Math.abs(k.y - b.y) * 2 < k.h + b.h + pad * 2,
    );
    if (!hit) kept.push(b);
  }
  return new Set(kept.map((b) => b.id));
};

/** Width of a one-line label in map units. */
export const labelWidth = (text: string, size: number): number =>
  text.length * GLYPH * size;

export type SizedLabel = {
  x: number;
  y: number;
  size: number;
  lines: string[];
};

/** Two-line continent names can still touch where lands interlock. */
const overlaps = (a: SizedLabel, b: SizedLabel): boolean =>
  Math.abs(a.x - b.x) <
    labelHalfWidth(a.lines, a.size) + labelHalfWidth(b.lines, b.size) &&
  Math.abs(a.y - b.y) * 2 <
    a.size * 1.1 * a.lines.length + b.size * 1.1 * b.lines.length;

/**
 * Shrinks names that touch, a step at a time, until none do: every continent
 * name stays on the map instead of one being dropped (#52). Sizes are map
 * units; `minSize` is the floor.
 */
export const shrinkApart = <T extends SizedLabel>(
  labels: T[],
  minSize: number,
): T[] => {
  const out = labels.map((l) => ({ ...l }));
  for (let pass = 0; pass < 12; pass++) {
    let moved = false;
    for (let i = 0; i < out.length; i++)
      for (let j = i + 1; j < out.length; j++) {
        const a = out[i];
        const b = out[j];
        if (!a || !b || !overlaps(a, b)) continue;
        a.size = Math.max(minSize, a.size * 0.9);
        b.size = Math.max(minSize, b.size * 0.9);
        moved = true;
      }
    if (!moved) break;
  }
  return out;
};

export type PlacedName<R> = SizedLabel & { r: R; box: Box };

/**
 * Every continent's name, each inside its own land (map width `mapW`),
 * shrunk apart so none overlap but never below CONTINENT_MIN_PX on screen.
 * `box` is where each name sits, in map units. The game map and the feed
 * splash both place names with this.
 */
export const placeContinentNames = <
  R extends { name: string; x: number; y: number },
>(
  continents: { r: R; box: Box }[],
  ppu: number,
  k: number,
  mapW: number,
): PlacedName<R>[] => {
  const u = 1 / (k * ppu); // one screen pixel in map units at this zoom
  const sized = continents.map(({ r, box }) => {
    const { size, lines } = continentLabel(r.name, box, ppu, k, r.x);
    const half = labelHalfWidth(lines, size) + 4 * u;
    const x = Math.min(mapW - half, Math.max(half, r.x));
    return { r, size, lines, x, y: r.y };
  });
  return shrinkApart(sized, CONTINENT_MIN_PX * u).map((l) => {
    const half = labelHalfWidth(l.lines, l.size);
    const h = (l.lines.length * l.size * 1.1) / 2;
    return {
      ...l,
      box: { x0: l.x - half, y0: l.y - h, x1: l.x + half, y1: l.y + h },
    };
  });
};
