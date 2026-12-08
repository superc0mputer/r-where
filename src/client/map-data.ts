import { ATLAS, atlasShapes } from '../shared/atlas';
import { pathOf } from '../shared/hexgrid';
import { countryFill } from './shade';

/** The atlas outlines as SVG path data, for the game map and the feed splash. */
// Outlines never change, so build their path data once.
const { countries, continents } = atlasShapes();
export const COUNTRIES = ATLAS.subs.map((s) => {
  const shape = countries.get(s.sub);
  return {
    s,
    d: shape ? pathOf(shape.rings) : '',
    box: shape?.box ?? { x0: s.x, y0: s.y, x1: s.x, y1: s.y },
    fill: countryFill(s.region, s.shade),
  };
});
export const CONTINENTS = ATLAS.regions.map((r) => {
  const shape = continents.get(r.id);
  return {
    r,
    d: shape ? pathOf(shape.rings) : '',
    box: shape?.box ?? { x0: r.x, y0: r.y, x1: r.x, y1: r.y },
  };
});
export const PATH_OF = new Map(COUNTRIES.map((c) => [c.s.sub, c.d]));

