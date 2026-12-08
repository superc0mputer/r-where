/** Share of the continent colour in each shade; the rest is plain land. */
const SHADES = [64, 44, 80, 34, 72, 54];

/** A country's fill: its continent's hue mixed with land at its shade. The
 * game map and the feed splash both use it, so they look the same. */
export const countryFill = (region: string, shade: number): string =>
  `color-mix(in oklab, var(--hue-${region}) ${SHADES[shade % SHADES.length] ?? 50}%, var(--land))`;
