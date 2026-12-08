import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import type { CrowdView, GuessResult, Point } from '../../shared/api';
import { ATLAS, atlasShapes, countryAt, landBox } from '../../shared/atlas';
import {
  WHOLE_MAP,
  easeInOut,
  flyStep,
  gestureStep,
  homeView,
  revealView,
  screenToMap,
  settleView,
  viewBoxOf,
} from '../../shared/camera';
import type { Camera, Rect } from '../../shared/camera';
import { MAP_H, MAP_W } from '../../shared/constants';
import { pathOf } from '../../shared/hexgrid';
import {
  continentLabel,
  continentOpacity,
  countryLabelSize,
  labelHalfWidth,
  labelWidth,
  placeLabels,
} from '../../shared/labels';
import {
  REVEAL_END,
  REVEAL_START,
  flightMs,
  revealFrame,
} from '../../shared/reveal';
import type { RevealFrame } from '../../shared/reveal';
import { Pin, PinGradients } from './Pin';

type Props = {
  pin: Point | null;
  reveal: GuessResult | null;
  crowd: CrowdView | null;
  onPin?: (p: Point) => void;
};

/** Share of the continent colour in each shade; the rest is plain land. */
const SHADES = [64, 44, 80, 34, 72, 54];

// Outlines never change, so build their path data once.
const { countries, continents } = atlasShapes();
const COUNTRIES = ATLAS.subs.map((s) => {
  const shape = countries.get(s.sub);
  return {
    s,
    d: shape ? pathOf(shape.rings) : '',
    box: shape?.box ?? { x0: s.x, y0: s.y, x1: s.x, y1: s.y },
    fill: `color-mix(in oklab, var(--hue-${s.region}) ${SHADES[s.shade % SHADES.length] ?? 50}%, var(--land))`,
  };
});
const CONTINENTS = ATLAS.regions.map((r) => {
  const shape = continents.get(r.id);
  return {
    r,
    d: shape ? pathOf(shape.rings) : '',
    box: shape?.box ?? { x0: r.x, y0: r.y, x1: r.x, y1: r.y },
  };
});
const PATH_OF = new Map(COUNTRIES.map((c) => [c.s.sub, c.d]));
const COUNTRIES_BY_SIZE = [...COUNTRIES].sort(
  (a, b) => b.s.members - a.s.members,
);
const LAND_BOX = landBox();
// One tile of a flat-top honeycomb, HEX map units per side.
const HEX = 14;
const HEX_H = (HEX * Math.sqrt(3)) / 2;
const HEX_TILE = `M0 ${HEX_H}L${HEX / 2} 0H${1.5 * HEX}L${2 * HEX} ${HEX_H}L${1.5 * HEX} ${2 * HEX_H}H${HEX / 2}ZM${2 * HEX} ${HEX_H}H${3 * HEX}`;
// The sea grid never changes: one element, reaching far past the map so a
// very tall frame never shows its edge.
const SEA = (
  <rect
    className="sea"
    x={-2 * MAP_W}
    y={-3 * MAP_H}
    width={5 * MAP_W}
    height={7 * MAP_H}
  />
);
// The land never changes either: one element, so React skips it on every pan frame.
const LAND = (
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
);

/**
 * Continent and country names for a zoom: continents first, then countries
 * biggest first, dropping overlaps. Hidden for the true sub, which has its own label.
 */
const labelLayer = (k: number, ppu: number, truthSub: string | undefined) => {
  const u = 1 / (k * ppu); // one screen pixel in map units at this zoom
  // Labels: continents first, then countries biggest first; drop overlaps.
  const fade = continentOpacity(k);
  // Fading continent names stop claiming space so country names can show.
  const continentLabels =
    fade >= 0.5
      ? CONTINENTS.map(({ r, box }) => {
          const { size, lines } = continentLabel(r.name, box, ppu, k);
          const half = labelHalfWidth(lines, size) + 4 * u;
          const x = Math.min(MAP_W - half, Math.max(half, r.x));
          return { r, size, lines, x, half };
        })
      : [];
  const countryLabels = COUNTRIES_BY_SIZE.flatMap(({ s, box }) => {
    if (truthSub === s.sub) return [];
    const size = countryLabelSize(`r/${s.sub}`, box, ppu, k);
    return size ? [{ s, size }] : [];
  });
  const shownLabels = placeLabels(
    [
      ...continentLabels.map((c) => ({
        id: c.r.id,
        x: c.x,
        y: c.r.y,
        w: c.half * 2,
        h: c.size * 1.1 * c.lines.length,
      })),
      ...countryLabels.map((c) => ({
        id: `r/${c.s.sub}`,
        x: c.s.x,
        y: c.s.y,
        w: labelWidth(`r/${c.s.sub}`, c.size),
        h: c.size,
      })),
    ],
    3 * u,
  );
  return (
    <>
      {countryLabels.map(
        ({ s, size }) =>
          shownLabels.has(`r/${s.sub}`) && (
            <text
              key={s.sub}
              className="country-label"
              x={s.x}
              y={s.y}
              fontSize={size}
              textAnchor="middle"
              dominantBaseline="middle"
            >
              r/{s.sub}
            </text>
          ),
      )}
      {continentLabels.map(({ r, size, lines, x }) => {
        if (!shownLabels.has(r.id)) return null;
        const y0 = r.y - ((lines.length - 1) * size * 1.1) / 2;
        return (
          <text
            key={r.id}
            className="continent-label"
            x={x}
            y={y0}
            fontSize={size}
            opacity={fade}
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

/** How long the map takes to ease back to the whole view after a drag. */
const SETTLE_MS = 250;
/** Wheel events this far apart count as one gesture. */
const WHEEL_IDLE_MS = 200;

/** Screen pixels a pointer may move and still count as a tap. */
const TAP_SLOP = 8;

type Gesture = {
  pointers: Map<number, Point>;
  start: Point | null;
  moved: boolean;
};

const prefersReducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/**
 * Crowd heatmap: each pin is a soft blob of fixed screen size (DESIGN.md: marks
 * keep their size on screen); where blobs overlap their alpha adds up, so the
 * shade shows density. The radial fill is the data, not decoration, and is far
 * cheaper on phones than blurring the whole map with an SVG filter.
 */
const HEAT_PX = 18;

/** Wheel delta in pixels, whatever unit the browser reports. */
const wheelPx = (e: WheelEvent) =>
  e.deltaMode === 1
    ? e.deltaY * 16
    : e.deltaMode === 2
      ? e.deltaY * window.innerHeight
      : e.deltaY;

/**
 * The atlas. Tap to place the pin; drag to pan; pinch or wheel to zoom.
 * After a guess (reveal set) it flies from the current view to the truth,
 * drawing the line from your pin, shows the true sub, then fades in the crowd
 * heatmap. Touching the map mid-flight hands the camera back to the player.
 * Marks keep their screen size at any zoom, so sizes are divided by k.
 */
export const AtlasMap = ({ pin, reveal, crowd, onPin }: Props) => {
  const ref = useRef<SVGSVGElement>(null);
  // The parent remounts the map per round (key) and keeps it through the reveal,
  // so the flight starts from wherever the player was looking.
  const [initial] = useState<Camera>(() =>
    reveal ? revealView(reveal.pin, reveal.truth) : WHOLE_MAP,
  );
  const [frame, setFrame] = useState<RevealFrame>(
    reveal ? REVEAL_END : REVEAL_START,
  );
  const mountedRevealed = useRef(reveal !== null);
  // Set when the player pans or zooms mid-flight: the flight stops moving the camera.
  const steered = useRef(false);
  // True while the reveal flight runs (until it lands or the player steers).
  const flying = useRef(false);
  const g = useRef<Gesture>({ pointers: new Map(), start: null, moved: false });
  const [cam, setCamState] = useState<Camera>(initial);
  // Gestures read the camera synchronously; React state may lag behind batched events.
  const camRef = useRef<Camera>(initial);
  // Gestures can fire several events per frame: render the camera at most once a frame.
  const paintReq = useRef(0);
  const paint = useRef(() => {
    if (paintReq.current) return;
    paintReq.current = requestAnimationFrame(() => {
      paintReq.current = 0;
      setCamState(camRef.current);
    });
  });
  // After a gesture near the whole-map zoom, ease back to the whole map.
  const settleReq = useRef(0);
  const stopSettle = useRef(() => {
    cancelAnimationFrame(settleReq.current);
    settleReq.current = 0;
  });
  const settle = useRef(() => {
    if (g.current.pointers.size > 0) return; // a gesture is still going
    if (flying.current && !steered.current) return; // the reveal flight owns the camera
    const from = camRef.current;
    const to = settleView(from);
    if (!to) return;
    const reduced = prefersReducedMotion();
    let t0: number | null = null;
    const tick = (now: number) => {
      t0 ??= now;
      const t = reduced ? 1 : Math.min(1, (now - t0) / SETTLE_MS);
      const c = flyStep(from, to, easeInOut(t));
      steered.current = true; // the reveal flight stops moving the camera
      camRef.current = c;
      setCamState(c);
      settleReq.current = t < 1 ? requestAnimationFrame(tick) : 0;
    };
    stopSettle.current();
    settleReq.current = requestAnimationFrame(tick);
  });
  useEffect(
    () => () => {
      cancelAnimationFrame(paintReq.current);
      paintReq.current = 0;
      stopSettle.current();
    },
    [],
  );
  // Only gestures call this: a real pan or pinch mid-flight takes the camera over.
  const setCam = (c: Camera) => {
    steered.current = true;
    camRef.current = c;
    paint.current();
  };

  const rect = (): Rect | null => ref.current?.getBoundingClientRect() ?? null;

  const homed = useRef(false);
  // Screen pixels per map unit at zoom 1, for label sizes.
  const [ppu, setPpu] = useState(0.5);
  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    const obs = new ResizeObserver(([e]) => {
      if (!e) return;
      const { width, height } = e.contentRect;
      if (!(width > 0 && height > 0)) return;
      setPpu(Math.min(width / MAP_W, height / MAP_H));
      // Once, on the first real size: a tall phone opens zoomed in on the
      // land instead of a thin strip of map between two seas.
      if (homed.current) return;
      homed.current = true;
      if (mountedRevealed.current || steered.current || flying.current) return;
      const home = homeView(width / height, LAND_BOX);
      camRef.current = home;
      setCamState(home);
    });
    obs.observe(svg);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!reveal || mountedRevealed.current) return;
    const from = camRef.current;
    const to = revealView(reveal.pin, reveal.truth);
    const flyMs = flightMs(from, to);
    const reduced = prefersReducedMotion();
    stopSettle.current();
    steered.current = false;
    flying.current = true;
    let raf = 0;
    let t0: number | null = null;
    let lastFly = -1;
    const tick = (now: number) => {
      t0 ??= now;
      const f = revealFrame(now - t0, flyMs, reduced);
      if (!steered.current && f.fly !== lastFly) {
        lastFly = f.fly;
        const c = flyStep(from, to, f.fly);
        camRef.current = c;
        setCamState(c);
      }
      setFrame(f);
      if (f.done) flying.current = false;
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      flying.current = false;
    };
  }, [reveal]);

  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    let idle = 0;
    // Non-passive so the page itself never scrolls while zooming the map.
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      steered.current = true;
      stopSettle.current();
      clearTimeout(idle);
      idle = window.setTimeout(() => settle.current(), WHEEL_IDLE_MS);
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
      paint.current();
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      clearTimeout(idle);
      svg.removeEventListener('wheel', onWheel);
    };
  }, []);

  const forget = (id: number) => {
    const s = g.current;
    if (!s.pointers.delete(id)) return;
    s.moved = true;
    if (s.pointers.size === 0) {
      s.start = null;
      settle.current();
    }
  };

  const onDown = (e: PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    stopSettle.current();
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
    if (s.pointers.size === 0) {
      s.start = null;
      // Also after a tap: a tap may have interrupted an ease back to the whole map.
      settle.current();
    }
    const r = rect();
    if (!wasTap || !onPin || reveal || !r) return;
    const p = screenToMap(camRef.current, r, { x: e.clientX, y: e.clientY });
    onPin({
      x: Math.min(MAP_W, Math.max(0, p.x)),
      y: Math.min(MAP_H, Math.max(0, p.y)),
    });
  };

  const onLost = (e: PointerEvent<SVGSVGElement>) => forget(e.pointerId);

  const u = 1 / (cam.k * ppu); // one screen pixel in map units at this zoom
  const shown = reveal?.pin ?? pin;
  const here = shown ? countryAt(shown) : undefined;
  const truthPath = reveal ? (PATH_OF.get(reveal.truth.sub) ?? null) : null;
  // The line grows from your pin toward the truth while the map flies.
  const lineEnd = reveal && {
    x: reveal.pin.x + (reveal.truth.x - reveal.pin.x) * frame.fly,
    y: reveal.pin.y + (reveal.truth.y - reveal.pin.y) * frame.fly,
  };
  const heat = reveal && crowd && crowd.pins.length > 0 ? crowd.pins : null;

  // Labels depend only on zoom and size, not on panning: recompute them only then.
  const truthSub = reveal?.truth.sub;
  const labels = useMemo(
    () => labelLayer(cam.k, ppu, truthSub),
    [cam.k, ppu, truthSub],
  );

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
      <defs>
        <radialGradient id="crowd-heat">
          <stop offset="0" style={{ stopColor: 'var(--crowd)' }} />
          <stop
            offset="1"
            style={{ stopColor: 'var(--crowd)', stopOpacity: 0 }}
          />
        </radialGradient>
        <PinGradients />
        {/* The icon's hexagons, faint on the sea, so open water looks drawn. */}
        <pattern
          id="sea-hex"
          patternUnits="userSpaceOnUse"
          width={3 * HEX}
          height={HEX * Math.sqrt(3)}
        >
          <path className="sea-hex" d={HEX_TILE} />
        </pattern>
      </defs>
      {SEA}
      {LAND}
      {here && !reveal && (
        <path className="country-picked" d={PATH_OF.get(here.sub) ?? ''} />
      )}
      {heat && frame.crowd > 0 && (
        <g className="crowd-heat" opacity={frame.crowd} aria-hidden="true">
          {heat.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={HEAT_PX * u} />
          ))}
        </g>
      )}
      {truthPath && frame.truth > 0 && (
        <path className="country-truth" d={truthPath} opacity={frame.truth} />
      )}
      {labels}
      {reveal && lineEnd && (
        <>
          <line
            className="link"
            strokeDasharray={`${4 * u} ${4 * u}`}
            x1={reveal.pin.x}
            y1={reveal.pin.y}
            x2={lineEnd.x}
            y2={lineEnd.y}
          />
        </>
      )}
      {shown && <Pin at={shown} u={u} tone="you" />}
      {/* The answer lands as the icon's orange pin, on top of yours. */}
      {reveal && frame.truth > 0 && (
        <g opacity={frame.truth}>
          <Pin at={reveal.truth} u={u} tone="truth" />
          <text
            className="truth-label"
            x={reveal.truth.x}
            y={reveal.truth.y - 38 * u}
            fontSize={15 * u}
            textAnchor="middle"
          >
            r/{reveal.truth.sub}
          </text>
        </g>
      )}
    </svg>
  );
};
