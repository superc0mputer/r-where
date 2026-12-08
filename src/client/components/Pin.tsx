import type { Point } from '../../shared/api';

/**
 * The glossy gradients for pins (DESIGN.md): blue for yours, the icon's
 * orange for the answer. Put once in an SVG's <defs>.
 */
export const PinGradients = () => (
  <>
    <linearGradient id="pin-blue" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0" style={{ stopColor: 'var(--pin-1)' }} />
      <stop offset="0.55" style={{ stopColor: 'var(--pin-2)' }} />
      <stop offset="1" style={{ stopColor: 'var(--pin-3)' }} />
    </linearGradient>
    <linearGradient id="pin-orange" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0" style={{ stopColor: 'var(--gloss-1)' }} />
      <stop offset="0.55" style={{ stopColor: 'var(--gloss-2)' }} />
      <stop offset="1" style={{ stopColor: 'var(--gloss-3)' }} />
    </linearGradient>
  </>
);

type PinProps = {
  /** Where the tip touches the map. */
  at: Point;
  /** Map units per screen pixel, so the pin keeps one size on screen. */
  u: number;
  tone: 'you' | 'truth';
};

/** A glossy map pin: a shadow at the tip, the head, a shine and a white ball. */
export const Pin = ({ at: { x, y }, u, tone }: PinProps) => (
  <g className={`pin pin-${tone}`} aria-hidden="true">
    <ellipse
      className="pin-shadow"
      cx={x}
      cy={y}
      rx={7 * u}
      ry={2.5 * u}
    />
    {/* Keyed by position, so the drop plays again each time the pin moves. */}
    <g key={`${x},${y}`} className="pin-drop">
      <path
        className="pin-head"
        d={`M${x} ${y}l${-9 * u} ${-15 * u}a${10.5 * u} ${10.5 * u} 0 1 1 ${18 * u} 0z`}
      />
      <ellipse
        className="pin-shine"
        cx={x - 4 * u}
        cy={y - 26 * u}
        rx={3.5 * u}
        ry={2.2 * u}
      />
      <circle className="pin-ball" cx={x} cy={y - 21 * u} r={3.5 * u} />
    </g>
  </g>
);
