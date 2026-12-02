import { useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import type { CrowdView, GuessResult, Point } from '../../shared/api';
import { ATLAS } from '../../shared/atlas';
import {
  WHOLE_MAP,
  fitPoints,
  gestureStep,
  screenToMap,
  showSubLabels,
  viewBoxOf,
} from '../../shared/camera';
import type { Camera, Rect } from '../../shared/camera';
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
  pointers: Map<number, Point>;
  start: Point | null;
  moved: boolean;
};

/** Wheel delta in pixels, whatever unit the browser reports. */
const wheelPx = (e: WheelEvent) =>
  e.deltaMode === 1
    ? e.deltaY * 16
    : e.deltaMode === 2
      ? e.deltaY * window.innerHeight
      : e.deltaY;

/**
 * The atlas. Tap to place the pin; drag to pan; pinch or wheel to zoom.
 * After a guess it frames your pin and the truth, with the distance line and
 * crowd. Marks keep their screen size at any zoom, so sizes are divided by k.
 */
export const AtlasMap = ({ pin, reveal, crowd, onPin }: Props) => {
  const ref = useRef<SVGSVGElement>(null);
  // The parent remounts the map per round and phase (key), so this is the start view:
  // the whole map while playing, the pin and the answer framed on reveal.
  const [initial] = useState<Camera>(() =>
    reveal ? fitPoints(reveal.pin, reveal.truth) : WHOLE_MAP,
  );
  const [cam, setCamState] = useState<Camera>(initial);
  // Gestures read the camera synchronously; React state may lag behind batched events.
  const camRef = useRef<Camera>(initial);
  const setCam = (c: Camera) => {
    camRef.current = c;
    setCamState(c);
  };
  const g = useRef<Gesture>({ pointers: new Map(), start: null, moved: false });

  const rect = (): Rect | null => ref.current?.getBoundingClientRect() ?? null;

  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    // Non-passive so the page itself never scrolls while zooming the map.
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = svg.getBoundingClientRect();
      const p = { x: e.clientX, y: e.clientY };
      const next = gestureStep(
        camRef.current,
        r,
        p,
        p,
        Math.exp(-wheelPx(e) * 0.0015),
      );
      camRef.current = next;
      setCamState(next);
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, []);

  const forget = (id: number) => {
    const s = g.current;
    s.pointers.delete(id);
    s.moved = true;
    if (s.pointers.size === 0) s.start = null;
  };

  const onDown = (e: PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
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
    const r = rect();
    if (!prev || !r) return;
    const next = { x: e.clientX, y: e.clientY };
    if (s.pointers.size === 1) {
      if (
        s.start &&
        Math.hypot(next.x - s.start.x, next.y - s.start.y) > TAP_SLOP
      )
        s.moved = true;
      if (s.moved) setCam(gestureStep(camRef.current, r, prev, next, 1));
    } else if (s.pointers.size === 2) {
      const other = [...s.pointers.entries()].find(
        ([id]) => id !== e.pointerId,
      )?.[1];
      const before = other ? Math.hypot(prev.x - other.x, prev.y - other.y) : 0;
      if (other && before > 0) {
        const after = Math.hypot(next.x - other.x, next.y - other.y);
        const midPrev = {
          x: (prev.x + other.x) / 2,
          y: (prev.y + other.y) / 2,
        };
        const midNext = {
          x: (next.x + other.x) / 2,
          y: (next.y + other.y) / 2,
        };
        setCam(
          gestureStep(camRef.current, r, midPrev, midNext, after / before),
        );
      }
    }
    s.pointers.set(e.pointerId, next);
  };

  const onUp = (e: PointerEvent<SVGSVGElement>) => {
    const s = g.current;
    if (!s.pointers.has(e.pointerId)) return;
    const wasTap = s.pointers.size === 1 && !s.moved;
    s.pointers.delete(e.pointerId);
    if (s.pointers.size === 0) s.start = null;
    const r = rect();
    if (!wasTap || !onPin || reveal || !r) return;
    const p = screenToMap(camRef.current, r, { x: e.clientX, y: e.clientY });
    onPin({
      x: Math.min(MAP_W, Math.max(0, p.x)),
      y: Math.min(MAP_H, Math.max(0, p.y)),
    });
  };

  const onLost = (e: PointerEvent<SVGSVGElement>) => forget(e.pointerId);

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
      onPointerCancel={onLost}
      onLostPointerCapture={onLost}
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
          fontSize={16 * u}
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
            strokeDasharray={`${4 * u} ${4 * u}`}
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
