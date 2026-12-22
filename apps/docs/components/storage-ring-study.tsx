'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent, RefObject } from 'react';
import { drawnSummary } from './charts/chart-frame';
import { ChartDataView } from './charts/chart-data-view';
import { useChartDrawing } from './charts/use-chart-drawing';
import './storage-ring-study.css';

type CapacityRegion = 'used' | 'available';

/** Where the reading's arrival stands: out of view, growing from zero, or complete. */
type Arrival = 'waiting' | 'growing' | 'complete';

const center = 80;
/** Shared inner radius: every mark starts on the same circle and radiates outward. */
const markStart = 60;
/** Used marks are long and available marks short, so the outline steps at the reading. */
const markEnd = { used: 76, available: 67 } as const;
/** A used mark grows from an available mark's length, so the sweep turns one into the other. */
const markShort = (markEnd.available - markStart) / (markEnd.used - markStart);
/** Fine scale ring: structure, kept separate from the data marks. */
const scaleRadius = 54;

function polar(percent: number, radius: number) {
  const angle = ((percent * 3.6 - 90) * Math.PI) / 180;
  return {
    x: Math.round((center + radius * Math.cos(angle)) * 100) / 100,
    y: Math.round((center + radius * Math.sin(angle)) * 100) / 100,
  };
}

/** A drawn placeholder keeps its reading's width: each digit becomes a figure space. */
const drawn = (text: string) => text.replace(/\d/g, '\u2007');

/** One mark per percentage point. The marks are parts of the whole, not individual records. */
const markAngles = Array.from({ length: 100 }, (_, index) => index + 0.5);

/** Graduations every 10% on the scale ring; zero carries a longer registration tick. */
const graduations = Array.from({ length: 10 }, (_, index) => ({
  from: polar(index * 10, scaleRadius),
  to: polar(index * 10, index === 0 ? scaleRadius - 7 : scaleRadius - 3),
  registration: index === 0,
}));

function inspectionArc(start: number, end: number) {
  const from = polar(start, scaleRadius);
  const to = polar(end, scaleRadius);
  return `M ${from.x} ${from.y} A ${scaleRadius} ${scaleRadius} 0 ${end - start > 50 ? 1 : 0} 1 ${to.x} ${to.y}`;
}

/**
 * The reading arrives once, growing from zero (Dec 19). The server renders `growing`, so the
 * sweep starts with the first paint and needs no script; a ring out of view goes back to zero
 * and waits to be seen. The CSS ends on the true reading with or without this hook.
 */
function useArrival(
  still: boolean,
  drawing: boolean,
  root: RefObject<HTMLElement | null>,
  chart: RefObject<SVGSVGElement | null>,
) {
  const [state, setState] = useState<{ drawing: boolean; arrival: Arrival }>({
    drawing,
    arrival: still ? 'complete' : 'growing',
  });
  if (state.drawing !== drawing) {
    setState({ drawing, arrival: still ? 'complete' : 'growing' });
  }
  const { arrival } = state;

  useEffect(() => {
    if (drawing || arrival === 'complete' || !root.current || !chart.current) return;
    const element = root.current;
    const move = (next: Arrival) => setState((current) => ({ ...current, arrival: next }));
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1)!;
        if (arrival === 'waiting') {
          if (entry.intersectionRatio >= 0.5) move('growing');
        } else if (!entry.isIntersecting) {
          move('waiting');
        } else if (
          // Finished before hydration, or never started because of reduced motion.
          !element
            .getAnimations()
            .some((item) => item instanceof CSSAnimation && item.animationName === arrivalName)
        ) {
          move('complete');
        }
      },
      { threshold: [0, 0.5] },
    );
    observer.observe(chart.current);
    return () => observer.disconnect();
  }, [arrival, drawing, root, chart]);

  return {
    arrival,
    complete: () => setState((current) => ({ ...current, arrival: 'complete' })),
  };
}

/** The sweep's keyframes in storage-ring-study.css. */
const arrivalName = 'storage-arrival';

/**
 * Capacity ring, refined Oct 9 with the five data visualization rules: hairline marks,
 * structure separate from data, four slots, and one accent square. Docs-local study.
 */
export function StorageRingStudy({
  drawing = false,
  dataView = false,
  framed = false,
  large = false,
  still = false,
}: {
  /** Scale only, no marks and no numbers, while storage use loads (charts wave 1, C3). */
  drawing?: boolean;
  /** Offer the reading in Table below the ring (C2). The Charts page shows it; Card doesn't. */
  dataView?: boolean;
  /**
   * Lay the ring out like every other chart's frame: a title and summary above a plain foot
   * rule, as in `ChartFrame`. The chart gallery uses it beside the other charts; Card doesn't.
   */
  framed?: boolean;
  /**
   * Draw the ring at twice its Card size (CR19), on the Ring page only: the same 100 marks and
   * scale ring, with hairlines that do not scale, so each mark can be counted.
   */
  large?: boolean;
  /**
   * Show the reading complete, without growing it from zero. The landing workspace uses it: its
   * drawing copies the window, and its motion belongs to the scroll.
   */
  still?: boolean;
} = {}) {
  const detailId = useId();
  const root = useRef<HTMLDivElement>(null);
  const chart = useRef<SVGSVGElement>(null);
  const building = useChartDrawing(drawing, root);
  const { arrival, complete } = useArrival(still, drawing, root, chart);
  const used = 68;
  const [hovered, setHovered] = useState<CapacityRegion | null>(null);
  const [focused, setFocused] = useState<CapacityRegion | null>(null);
  const [selected, setSelected] = useState<CapacityRegion | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const activeRegion = dismissed ? null : (hovered ?? focused ?? selected);
  const available = 100 - used;
  const readouts = [
    { region: null, text: 'Total capacity: 100 parts.' },
    { region: 'used', text: `Used capacity: ${used} of 100 parts.` },
    { region: 'available', text: `Available capacity: ${available} of 100 parts.` },
  ] as const;
  const readout = readouts.find(({ region }) => region === activeRegion)!.text;

  function inspectPointer(event: PointerEvent<SVGSVGElement>) {
    if (event.pointerType === 'touch') return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - bounds.left) / bounds.width) * 160 - 80;
    const y = ((event.clientY - bounds.top) / bounds.height) * 160 - 80;
    if (Math.hypot(x, y) < 50 || Math.hypot(x, y) > 80) {
      setHovered(null);
      return;
    }
    const percent = (((Math.atan2(y, x) * 180) / Math.PI + 90 + 360) % 360) / 3.6;
    setHovered(percent < used ? 'used' : 'available');
  }

  return (
    <div
      ref={root}
      data-zao-slot="storage-study"
      data-zao-drawing={drawing ? '' : undefined}
      data-zao-building={building ? '' : undefined}
      aria-busy={drawing || undefined}
      data-inspection={activeRegion ?? 'none'}
      data-arrival={drawing || arrival === 'complete' ? undefined : arrival}
      className="storage-ring-study relative flex min-w-0 flex-col gap-3"
      style={{ '--storage-used': used, '--storage-mark-short': markShort } as CSSProperties}
      onAnimationEnd={(event) => {
        if (event.animationName === arrivalName) complete();
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        setDismissed(true);
        setSelected(null);
        setAnnouncement('Storage inspection dismissed.');
      }}
    >
      <div
        data-zao-slot="chart-head"
        className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 font-mono type-caption text-muted"
      >
        <span>storage.used</span>
        <span>1 mark = 1 part</span>
      </div>
      <div
        className="flex min-w-0 flex-wrap items-center justify-center gap-4"
        role="img"
        aria-label={drawing ? 'Loading storage use' : `Storage use at ${used} percent`}
      >
        <svg
          ref={chart}
          data-zao-slot="storage-chart"
          className={large ? 'size-64 shrink-0' : 'h-32 w-32 shrink-0'}
          viewBox="0 0 160 160"
          aria-hidden="true"
          focusable="false"
          onPointerMove={inspectPointer}
          onPointerEnter={(event) => {
            if (event.pointerType !== 'touch') setDismissed(false);
          }}
          onPointerLeave={() => {
            setHovered(null);
          }}
        >
          <g data-zao-slot="storage-scale" fill="none" strokeWidth="1">
            <circle
              cx={center}
              cy={center}
              r={scaleRadius}
              stroke="var(--zao-color-border-subtle)"
              vectorEffect="non-scaling-stroke"
            />
            {graduations.map(({ from, to, registration }) => (
              <line
                key={`${from.x}-${from.y}`}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke={
                  registration
                    ? 'var(--zao-color-border-strong)'
                    : 'var(--zao-color-border-default)'
                }
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </g>
          <g strokeWidth="1">
            {!drawing &&
              markAngles.map((percent, index) => {
                const state = index < used ? 'used' : 'available';
                const from = polar(percent, markStart);
                const to = polar(percent, markEnd[state]);
                return (
                  <line
                    key={index}
                    data-zao-slot="storage-mark"
                    data-state={state}
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    vectorEffect="non-scaling-stroke"
                    style={
                      {
                        '--storage-mark': index,
                        transformOrigin: `${from.x}px ${from.y}px`,
                      } as CSSProperties
                    }
                  />
                );
              })}
          </g>
          {/* One trace per region, each growing from the region's start to its value. The stroke is
              a hairline in the ring's own units: a non-scaling stroke would scale its dash. */}
          {!drawing &&
            (['used', 'available'] as const).map((region) => (
              <path
                key={region}
                data-zao-slot="storage-inspection-guide"
                data-region={region}
                className="storage-inspection-guide"
                d={inspectionArc(region === 'used' ? 0 : used, region === 'used' ? used : 100)}
                fill="none"
                stroke="var(--zao-color-fg-default)"
                strokeWidth={large ? 160 / 256 : 160 / 128}
                pathLength={region === 'used' ? used : available}
              />
            ))}
          <circle
            cx={center}
            cy={center}
            r="24"
            fill="none"
            stroke="var(--zao-color-border-subtle)"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
          {!drawing && (
            <rect
              data-zao-slot="chart-accent"
              x="77"
              y="77"
              width="6"
              height="6"
              fill="var(--zao-color-fg-default)"
            />
          )}
        </svg>
        <div
          className={`figure-mark flex min-w-0 flex-col gap-1${drawing ? ' construction-drawing' : ''}`}
          aria-hidden={drawing || undefined}
        >
          <span className="storage-reading type-heading figures-tabular">
            <span>{drawing ? drawn(`${used}%`) : `${used}%`}</span>
          </span>
          <small className="type-caption text-muted">Storage used</small>
          <span className="type-caption figures-tabular text-muted">
            {drawing ? drawn(`${available}% available`) : `${available}% available`}
          </span>
        </div>
      </div>

      <div
        className="flex max-w-full flex-wrap items-center justify-center gap-1 self-center"
        role="group"
        aria-label="Inspect storage capacity"
        // The group, not each control, ends the inspection, so crossing the gap between the two
        // goes straight from one region to the other.
        onPointerLeave={() => setHovered(null)}
      >
        {(['used', 'available'] as const).map((region) => (
          <button
            key={region}
            type="button"
            className="storage-region-control h-7 px-2 type-caption outline-focus focus-visible:outline-2 focus-visible:outline-offset-2"
            aria-label={`Inspect ${region} capacity`}
            aria-pressed={selected === region}
            aria-describedby={detailId}
            disabled={drawing}
            data-active={activeRegion === region ? '' : undefined}
            onPointerEnter={(event) => {
              if (event.pointerType === 'touch') return;
              setHovered(region);
              setDismissed(false);
            }}
            onFocus={() => {
              setHovered(null);
              setFocused(region);
              setDismissed(false);
            }}
            onBlur={() => setFocused(null)}
            onClick={() => {
              const next = selected === region ? null : region;
              setSelected(next);
              setDismissed(false);
              setAnnouncement(
                next
                  ? `Selected ${region} capacity: ${region === 'used' ? used : available}%.`
                  : 'Storage selection cleared.',
              );
            }}
          >
            {region === 'used' ? 'Used' : 'Available'}
          </button>
        ))}
      </div>
      {framed && (
        <div className="flex flex-col gap-1">
          <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <span className="type-label font-medium">Storage use</span>
            <span className="type-caption text-muted">Illustrative data</span>
          </span>
          <span
            data-zao-slot="chart-summary"
            className={`type-body text-muted${drawing ? ' construction-drawing' : ''}`}
          >
            <span aria-hidden={drawing || undefined}>
              {drawing
                ? drawnSummary
                : `${used}% of storage is in use, and ${available}% is available.`}
            </span>
          </span>
        </div>
      )}
      <div
        data-zao-slot="chart-foot"
        className={`${framed ? 'border-t border-subtle' : 'docs-rule-capped'} flex items-baseline justify-between gap-x-4 pt-2 font-mono type-caption figures-tabular`}
      >
        <p id={detailId} data-zao-slot="storage-detail" className="sr-only">
          {drawing ? '' : readout}
        </p>
        {/* Every readout shares one cell, so the longest sets the height and inspecting a region
            never changes it. Only the current one shows. */}
        <span
          data-zao-slot="storage-readout"
          className={`grid min-w-0${drawing ? ' construction-drawing' : ''}`}
          aria-hidden="true"
        >
          {readouts.map(({ region, text }) => (
            <span key={region ?? 'total'} data-current={text === readout ? '' : undefined}>
              {drawing ? drawn(text) : text}
            </span>
          ))}
        </span>
        <span className="shrink-0 text-muted">parts</span>
      </div>
      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {drawing ? 'Loading storage use' : announcement}
      </span>
      {dataView && (
        <ChartDataView
          title="Storage use"
          table={{
            columns: [
              { label: 'Region' },
              { label: 'Share', numeric: true },
              { label: 'Parts', numeric: true },
            ],
            rows: [
              ['Used', `${used}%`, `${used}`],
              ['Available', `${available}%`, `${available}`],
            ],
          }}
          disabled={drawing}
        />
      )}
    </div>
  );
}
