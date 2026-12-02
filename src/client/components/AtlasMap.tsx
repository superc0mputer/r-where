import { useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import type { CrowdView, GuessResult, Point } from '../../shared/api';
import { ATLAS } from '../../shared/atlas';
import {
  WHOLE_MAP,
  panBy,
  showSubLabels,
  viewBoxOf,
  zoomAt,
} from '../../shared/camera';
import type { Camera } from '../../shared/camera';
import { MAP_H, MAP_W } from '../../shared/constants';

type Props = {
  pin: Point | null;
  reveal: GuessResult | null;
  crowd: CrowdView | null;
  onPin?: (p: Point) => void;
};

/** Screen pixels a pointer may move and still count as a tap. */
const TAP_SLOP = 8;

type Gesture = {
  pointers: Map<number, { x: number; y: number }>;
  start: { x: number; y: number } | null;
  moved: boolean;
};

/**
 * The atlas. Tap to place the pin; drag to pan; pinch or wheel to zoom.
 * After a guess shows truth, distance line and crowd. Marks keep their screen
 * size at any zoom, so sizes below are divided by the zoom level.
 */
export const AtlasMap = ({ pin, reveal, crowd, onPin }: Props) => {
  const ref = useRef<SVGSVGElement>(null);
  const [cam, setCam] = useState<Camera>(WHOLE_MAP);
  const g = useRef<Gesture>({ pointers: new Map(), start: null, moved: false });

  const toMap = (clientX: number, clientY: number): Point | null => {
    const m = ref.current?.getScreenCTM();
    if (!m) return null;
    const p = new DOMPoint(clientX, clientY).matrixTransform(m.inverse());
    return {
      x: Math.min(MAP_W, Math.max(0, p.x)),
      y: Math.min(MAP_H, Math.max(0, p.y)),
    };
  };

  /** Map units per screen pixel at the current zoom. */
  const unitsPerPx = () => {
    const m = ref.current?.getScreenCTM();
    return m && m.a > 0 ? 1 / m.a : 0;
  };

  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    // Non-passive so the page itself never scrolls while zooming the map.
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const m = svg.getScreenCTM();
      if (!m) return;
      const at = new DOMPoint(e.clientX, e.clientY).matrixTransform(
        m.inverse(),
      );
      setCam((c) => zoomAt(c, at, Math.exp(-e.deltaY * 0.0015)));
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, []);

  const onDown = (e: PointerEvent<SVGSVGElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Capture can fail for a pointer the browser no longer tracks; the gesture still works.
    }
    const s = g.current;
    s.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (s.pointers.size === 1) {
      s.start = { x: e.clientX, y: e.clientY };
      s.moved = false;
    } else {
      s.moved = true; // a second finger makes this a pinch, never a tap
    }
  };

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const s = g.current;
    const prev = s.pointers.get(e.pointerId);
    if (!prev) return;
    const next = { x: e.clientX, y: e.clientY };
    const upp = unitsPerPx();
    if (s.pointers.size === 1) {
      if (
        s.start &&
        Math.hypot(next.x - s.start.x, next.y - s.start.y) > TAP_SLOP
      )
        s.moved = true;
      if (s.moved)
        setCam((c) =>
          panBy(c, -(next.x - prev.x) * upp, -(next.y - prev.y) * upp),
        );
    } else if (s.pointers.size === 2) {
      const other = [...s.pointers.entries()].find(
        ([id]) => id !== e.pointerId,
      )?.[1];
      if (other) {
        const before = Math.hypot(prev.x - other.x, prev.y - other.y);
        const after = Math.hypot(next.x - other.x, next.y - other.y);
        const mid = toMap((next.x + other.x) / 2, (next.y + other.y) / 2);
        const midDx = (next.x - prev.x) / 2;
        const midDy = (next.y - prev.y) / 2;
        if (mid && before > 0)
          setCam((c) =>
            panBy(zoomAt(c, mid, after / before), -midDx * upp, -midDy * upp),
          );
      }
    }
    s.pointers.set(e.pointerId, next);
  };

  const onUp = (e: PointerEvent<SVGSVGElement>) => {
    const s = g.current;
    const wasTap = s.pointers.size === 1 && !s.moved;
    s.pointers.delete(e.pointerId);
    if (s.pointers.size === 0) s.start = null;
    if (!wasTap || !onPin || reveal) return;
    const p = toMap(e.clientX, e.clientY);
    if (p) onPin(p);
  };

  const onCancel = (e: PointerEvent<SVGSVGElement>) => {
    g.current.pointers.delete(e.pointerId);
    g.current.moved = true;
  };

  const u = 1 / cam.k; // size of one on-screen unit at this zoom
  const shown = reveal?.pin ?? pin;

  return (
    <svg
      ref={ref}
      className="map"
      viewBox={viewBoxOf(cam)}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="Map of communities. Tap to place your pin, drag to move, pinch to zoom."
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onCancel}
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
          <circle className="sub-dot" cx={s.x} cy={s.y} r={3 * u} />
          {showSubLabels(cam) && (
            <text
              className="sub-label"
              x={s.x + 5 * u}
              y={s.y + 4 * u}
              fontSize={11 * u}
            >
              {s.sub}
            </text>
          )}
        </g>
      ))}
      {ATLAS.regions.map((r) => (
        <text
          key={r.id}
          className="region-label"
          x={r.x}
          y={r.y - 70}
          fontSize={16 * Math.sqrt(u)}
          textAnchor="middle"
        >
          {r.name}
        </text>
      ))}
      {reveal &&
        crowd?.pins.map((p, i) => (
          <circle key={i} className="crowd" cx={p.x} cy={p.y} r={9 * u} />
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
            r={9 * u}
          />
          <text
            className="truth-label"
            x={reveal.truth.x + 12 * u}
            y={reveal.truth.y - 10 * u}
            fontSize={15 * u}
          >
            r/{reveal.truth.sub}
          </text>
        </>
      )}
      {shown && <circle className="pin" cx={shown.x} cy={shown.y} r={8 * u} />}
    </svg>
  );
};
