import { useRef } from 'react';
import type { PointerEvent } from 'react';
import type { CrowdView, GuessResult, Point } from '../../shared/api';
import { ATLAS } from '../../shared/atlas';
import { MAP_H, MAP_W } from '../../shared/constants';

type Props = {
  pin: Point | null;
  reveal: GuessResult | null;
  crowd: CrowdView | null;
  onPin?: (p: Point) => void;
};

/** The atlas. Tap to place the pin; after a guess shows truth, distance line and crowd. */
export const AtlasMap = ({ pin, reveal, crowd, onPin }: Props) => {
  const ref = useRef<SVGSVGElement>(null);

  const toMap = (e: PointerEvent<SVGSVGElement>): Point | null => {
    const svg = ref.current;
    const m = svg?.getScreenCTM();
    if (!svg || !m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return {
      x: Math.min(MAP_W, Math.max(0, p.x)),
      y: Math.min(MAP_H, Math.max(0, p.y)),
    };
  };

  return (
    <svg
      ref={ref}
      className="map"
      viewBox={`0 0 ${MAP_W} ${MAP_H}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="Map of communities. Tap to place your pin."
      onPointerDown={(e) => {
        if (!onPin || reveal) return;
        const p = toMap(e);
        if (p) onPin(p);
      }}
    >
      {ATLAS.regions.map((r) => (
        <ellipse
          key={r.id}
          className="region"
          cx={r.x}
          cy={r.y + 10}
          rx={115}
          ry={95}
        />
      ))}
      {ATLAS.subs.map((s) => (
        <g key={s.sub}>
          <circle className="sub-dot" cx={s.x} cy={s.y} r={3} />
          <text className="sub-label" x={s.x + 5} y={s.y + 4}>
            {s.sub}
          </text>
        </g>
      ))}
      {ATLAS.regions.map((r) => (
        <text
          key={r.id}
          className="region-label"
          x={r.x}
          y={r.y - 70}
          textAnchor="middle"
        >
          {r.name}
        </text>
      ))}
      {reveal &&
        crowd?.pins.map((p, i) => (
          <circle key={i} className="crowd" cx={p.x} cy={p.y} r={9} />
        ))}
      {reveal && (
        <>
          <line
            className="link"
            x1={reveal.pin.x}
            y1={reveal.pin.y}
            x2={reveal.truth.x}
            y2={reveal.truth.y}
          />
          <circle
            className="truth"
            cx={reveal.truth.x}
            cy={reveal.truth.y}
            r={9}
          />
          <text
            className="truth-label"
            x={reveal.truth.x + 12}
            y={reveal.truth.y - 10}
          >
            r/{reveal.truth.sub}
          </text>
        </>
      )}
      {(reveal?.pin ?? pin) && (
        <circle
          className="pin"
          cx={(reveal?.pin ?? pin)!.x}
          cy={(reveal?.pin ?? pin)!.y}
          r={8}
        />
      )}
    </svg>
  );
};
