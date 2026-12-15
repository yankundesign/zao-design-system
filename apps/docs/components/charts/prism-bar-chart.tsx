'use client';

import { useState } from 'react';
import { AccentSquare, ChartFrame, ChartLabel, Ruler, fittedDash } from './chart-frame';
import { ChartInspector, useInspection } from './chart-inspector';
import { barReading, count } from './bar-chart';
import { regionCalls, regions, regionScaleMax, stepRegionCalls } from './data';
import { crisp, useChartWidth } from './use-chart-width';
import { useDepthAxis } from './use-depth-axis';
import { LiveSimulationSwitch, useLiveSimulation } from './use-live-simulation';

/** Geist Mono's advance at the caption role's 12px, for placing the accent beside a label. */
const captionAdvance = 7.4;
const fen = 4;

/**
 * Prism proportions (charts wave 2, P2): the face is half its slot, rounded down to the fen,
 * from 12 to 48px; the depth is a third of the face, rounded down to the fen, at least 4px,
 * and every bar in the plot shares it.
 */
export function prismProportions(slot: number) {
  const face = Math.min(48, Math.max(12, Math.floor(slot / 2 / fen) * fen));
  const depth = Math.max(fen, Math.floor(face / 3 / fen) * fen);
  return { face, depth };
}

/**
 * Bar's prism form: its front face carries the reading at true height on the ruler (P6). At
 * rest every bar is a flat front face, and the lead bar is built in ink with the accent
 * (P3, P4). Hovering or focusing a bar previews it in full: an ink face and its two planes.
 * Selecting it keeps it so while other bars are previewed (Yankun, Oct 31). Nothing tweens
 * (P5).
 *
 * The planes follow the finish's depth axis, like every component's (Yankun, Dec 14): the
 * front face is the part nearest the viewer and its back sits one shared depth behind it,
 * against the axis. With Su's up-and-right axis the planes show on the left and below, as
 * they do on the Card the chart sits in, so one frame holds one projection.
 */
export function PrismBarChart({
  compact = false,
  drawing = false,
}: {
  compact?: boolean;
  drawing?: boolean;
}) {
  const [plotRef, width] = useChartWidth<HTMLDivElement>();
  const [values, setValues] = useState(regionCalls);
  const simulation = useLiveSimulation(() => setValues((current) => stepRegionCalls(current)));
  const inspection = useInspection(values.length);

  const left = 8;
  const right = width - 8;
  const slot = (right - left) / values.length;
  const { face, depth } = prismProportions(slot);
  const axis = useDepthAxis(plotRef);
  // From a face's corner to its back's: one depth against the axis.
  const backX = -axis.x * depth || 0;
  const backY = -axis.y * depth || 0;
  // The plot reserves the depth on the side the planes show, above the scale's top or below
  // the ruler, so the tallest bar keeps its planes and label inside it and the region names
  // stay clear of a plane under the ruler.
  const above = Math.max(0, -backY);
  const below = Math.max(0, backY);
  const top = 28 + above;
  const height = (compact ? 176 : 216) + above + below;
  const baseline = height - 30 - below;
  const y = (value: number) => baseline - (value / regionScaleMax) * (baseline - top);
  const { average, lead, summary, readout, table, data } = barReading(values, inspection.active, {
    left,
    slot,
    height,
  });
  const active = inspection.active;
  const selected = inspection.selected;
  const built = selected ?? lead;
  const averageY = crisp(y(average));
  const b = crisp(baseline);

  return (
    <ChartFrame
      kind="bar-prism"
      series="calls.by_region"
      scale="last 24 h"
      title="Calls by region"
      summary={summary}
      readout={readout}
      unit="calls"
      announcement={inspection.announcement}
      table={compact ? undefined : table}
      drawing={drawing}
      drawingLabel="Loading calls by region"
      controls={
        compact ? undefined : (
          <LiveSimulationSwitch
            running={simulation.running}
            onRunningChange={simulation.setRunning}
          />
        )
      }
    >
      <div ref={plotRef} className="chart-plot" style={{ height }}>
        <svg width={width} height={height} aria-hidden="true" focusable="false">
          <Ruler x0={left} x1={right} y={baseline} />
          {!drawing && (
            <>
              {values.map((value, index) => {
                const x0 = Math.round(left + slot * index + (slot - face) / 2) + 0.5;
                const x1 = x0 + face - 1;
                const h = Math.round(y(value)) + 0.5;
                const isBuilt = index === built;
                const inspected = index === active;
                // The previewed bar and the selected bar stand in full; the rest stay flat.
                const raised = inspected || index === selected;
                const inked = isBuilt || raised;
                const center = (x0 + x1) / 2;
                const labelY = h - above - fen;
                const label = count.format(value);
                // The face's edges its back shows past: the side the axis points away from,
                // and the top or the foot likewise. Each plane joins one of them to the back.
                const sideX = backX < 0 ? x0 : x1;
                const farX = backX < 0 ? x1 : x0;
                const endY = backY < 0 ? h : b;
                const farY = backY < 0 ? b : h;
                const sidePlane = backX
                  ? `M${sideX} ${h}L${sideX + backX} ${h + backY}V${b + backY}L${sideX} ${b}Z`
                  : null;
                const endPlane = backY
                  ? `M${x0} ${endY}L${x0 + backX} ${endY + backY}H${x1 + backX}L${x1} ${endY}Z`
                  : null;
                // Each plane edge drawn once (shared edges never double up). The front face
                // is drawn last, so it owns its three edges.
                const edges =
                  `M${sideX} ${farY}L${sideX + backX} ${farY + backY}V${endY + backY}` +
                  `H${farX + backX}L${farX} ${endY}` +
                  `M${sideX} ${endY}L${sideX + backX} ${endY + backY}`;
                const front = `M${x0} ${b}V${h}H${x1}V${b}`;
                return (
                  <g
                    key={regions[index]!.id}
                    data-zao-slot="chart-mark"
                    data-zao-prism=""
                    data-state={isBuilt ? 'built' : inspected ? 'active' : 'rest'}
                    data-depth={raised ? 'shown' : undefined}
                  >
                    {raised && (
                      <>
                        {endPlane && (
                          <path
                            data-zao-slot="chart-prism-end"
                            className="chart-prism-plane-end"
                            d={endPlane}
                          />
                        )}
                        {sidePlane && (
                          <path
                            data-zao-slot="chart-prism-side"
                            className="chart-prism-plane-side"
                            d={sidePlane}
                          />
                        )}
                        {/* Unpainted until forced colors outline the planes. */}
                        <path
                          data-zao-slot="chart-prism-edges"
                          className="chart-prism-edges"
                          d={edges}
                        />
                      </>
                    )}
                    <path
                      data-zao-slot="chart-prism-face"
                      data-chart-ink={inked ? 'data' : 'muted'}
                      data-chart-fill={inked ? '' : undefined}
                      d={front}
                      fill={inked ? 'var(--zao-color-fg-default)' : 'none'}
                      stroke={inked ? 'var(--zao-color-fg-default)' : 'var(--zao-color-fg-muted)'}
                      strokeWidth="1"
                    />
                    <ChartLabel x={center} y={labelY} strong={inked}>
                      {label}
                    </ChartLabel>
                    {isBuilt && (
                      <AccentSquare
                        x={center - (label.length * captionAdvance) / 2 - fen - 3}
                        y={labelY - 4}
                      />
                    )}
                    <ChartLabel x={center} y={baseline + below + 20} strong={inspected}>
                      {regions[index]!.id}
                    </ChartLabel>
                  </g>
                );
              })}
              {/* References stay in the front plane: drawn over every prism (P6). */}
              <line
                data-zao-slot="chart-reference"
                data-chart-ink="muted"
                x1={left}
                x2={right}
                y1={averageY}
                y2={averageY}
                stroke="var(--zao-color-fg-muted)"
                strokeWidth="1"
                strokeDasharray={fittedDash(right - left)}
              />
              <ChartLabel x={right} y={averageY - 6} anchor="end">
                avg {average}
              </ChartLabel>
            </>
          )}
        </svg>
        {!drawing && (
          <ChartInspector
            inspection={inspection}
            data={data}
            width={width}
            height={height}
            name="calls by region"
          />
        )}
      </div>
    </ChartFrame>
  );
}
