import { memo } from 'react';
import { MAP_H, MAP_W } from '../../shared/constants';
import { placeContinentNames } from '../../shared/labels';
import { CONTINENTS, COUNTRIES } from '../map-data';

/**
 * The atlas as the game draws it: the sea grid, the land and the continent
 * names. The game map (AtlasMap) and the feed splash both draw from here, so
 * they always look the same.
 */

// One tile of a flat-top honeycomb, HEX map units per side.
const HEX = 14;
const HEX_H = (HEX * Math.sqrt(3)) / 2;
const HEX_TILE = `M0 ${HEX_H}L${HEX / 2} 0H${1.5 * HEX}L${2 * HEX} ${HEX_H}L${1.5 * HEX} ${2 * HEX_H}H${HEX / 2}ZM${2 * HEX} ${HEX_H}H${3 * HEX}`;

/** The icon's hexagons, faint on the sea, so open water looks drawn. Goes in <defs>. */
export const SeaPattern = () => (
  <pattern
    id="sea-hex"
    patternUnits="userSpaceOnUse"
    width={3 * HEX}
    height={HEX * Math.sqrt(3)}
  >
    <path className="sea-hex" d={HEX_TILE} />
  </pattern>
);

// The sea grid never changes: reaching far past the map so a very tall frame
// never shows its edge. Memoised, so React skips it on every pan frame.
export const Sea = memo(() => (
  <rect
    className="sea"
    x={-2 * MAP_W}
    y={-3 * MAP_H}
    width={5 * MAP_W}
    height={7 * MAP_H}
  />
));

// The land never changes either.
export const Land = memo(() => (
  <>
    {CONTINENTS.map(({ r, d }) => (
      <path key={r.id} className="coast" d={d} />
    ))}
    {COUNTRIES.map(({ s, d, fill }) => (
      <path key={s.sub} className="country" d={d} style={{ fill }} />
    ))}
    {CONTINENTS.map(({ r, d }) => (
      <path key={r.id} className="shore" d={d} />
    ))}
  </>
));

type NamesProps = {
  /** Zoom: 1 is the whole map. */
  k: number;
  /** Screen pixels per map unit at k = 1. */
  ppu: number;
  opacity?: number;
};

/**
 * Every continent's name, each inside its own land, shrunk apart so none
 * overlap but never below 10 px on screen.
 */
export const ContinentNames = ({ k, ppu, opacity = 1 }: NamesProps) => {
  const labels = placeContinentNames(CONTINENTS, ppu, k, MAP_W);
  return (
    <>
      {labels.map(({ r, size, lines, x }) => {
        const y0 = r.y - ((lines.length - 1) * size * 1.1) / 2;
        return (
          <text
            key={r.id}
            className="continent-label"
            x={x}
            y={y0}
            fontSize={size}
            opacity={opacity}
            textAnchor="middle"
            dominantBaseline="middle"
          >
            {lines.map((line, i) => (
              <tspan key={i} x={x} dy={i === 0 ? 0 : size * 1.1}>
                {line}
              </tspan>
            ))}
          </text>
        );
      })}
    </>
  );
};
