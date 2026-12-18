'use client';

import { useState } from 'react';
import { ChartFrame, ChartLabel, counted } from './chart-frame';
import { ChartInspector, useInspection } from './chart-inspector';
import {
  activityStep,
  activitySteps,
  initialActivity,
  isFutureCell,
  nowCell,
  weekdayNames,
  weekdays,
} from './data';
import { crisp, useChartWidth } from './use-chart-width';
import { LiveSimulationSwitch, useLiveSimulation } from './use-live-simulation';

/**
 * Five evenly spaced mixes of default ink into the canvas. Mixing two semantic
 * roles keeps the order in Su light and dark and in any study; the percentages are
 * study values until Yankun chooses a data ramp (DV3).
 */
const ramp = [14, 32, 52, 74, 100].map(
  (ink) => `color-mix(in oklab, var(--zao-color-fg-default) ${ink}%, var(--zao-color-bg-canvas))`,
);
const hourLabel = (hour: number) => `${String(hour).padStart(2, '0')}:00`;
const count = new Intl.NumberFormat('en-US');

/** Square cells in five gray steps; the current hour gets ink accent brackets. */
export function HeatmapChart({
  compact = false,
  drawing = false,
}: {
  compact?: boolean;
  drawing?: boolean;
}) {
  const [plotRef, width] = useChartWidth<HTMLDivElement>();
  const [values, setValues] = useState(initialActivity);
  const simulation = useLiveSimulation(() =>
    setValues((rows) =>
      rows.map((row, day) =>
        row.map((value, hour) =>
          day === nowCell.day && hour === nowCell.hour && value !== null
            ? Math.min(64, value + 1 + Math.floor(Math.random() * 3))
            : value,
        ),
      ),
    ),
  );
  const inspection = useInspection(7 * 24);

  const left = 36;
  const pitch = Math.max(8, Math.min(compact ? 20 : 28, Math.floor((width - left - 4) / 24)));
  const cell = pitch - 2;
  const top = 4;
  const gridBottom = top + pitch * 7;
  const legendStep = 44;
  const wrapLegend = left + legendStep * 5 + 112 > width;
  const legendY = gridBottom + 40;
  const height = legendY + (wrapLegend ? 28 : 8);
  const active = inspection.active;
  const activeHour = active === null ? null : active % 24;

  let peak = { day: 0, hour: 0, value: -1 };
  let total = 0;
  values.forEach((row, day) =>
    row.forEach((value, hour) => {
      if (value === null) return;
      total += value;
      if (value > peak.value) peak = { day, hour, value };
    }),
  );
  const describe = (day: number, hour: number) => {
    const value = values[day]![hour] ?? null;
    const now = day === nowCell.day && hour === nowCell.hour;
    return {
      value,
      now,
      text: value === null ? 'no data yet' : counted(value, 'event'),
    };
  };
  const data = values.flatMap((row, day) =>
    row.map((_, hour) => {
      const { text, now } = describe(day, hour);
      return {
        x: left + hour * pitch - 1,
        y: top + day * pitch - 1,
        width: pitch,
        height: pitch,
        label: `${weekdayNames[day]} ${hourLabel(hour)}: ${text}${now ? ', now' : ''}`,
      };
    }),
  );
  const table = {
    columns: [
      { label: 'Day' },
      ...Array.from({ length: 24 }, (_, hour) => ({ label: hourLabel(hour), numeric: true })),
    ],
    rows: values.map((row, day) => [
      weekdayNames[day]!,
      ...row.map((value) => (value === null ? 'No data yet' : `${value}`)),
    ]),
  };
  const readout = (() => {
    if (active === null)
      return `${counted(total, 'event', count.format(total))} so far · peak ${weekdays[peak.day]} ${hourLabel(peak.hour)}`;
    const day = Math.floor(active / 24);
    const hour = active % 24;
    const { text, now } = describe(day, hour);
    return `${weekdays[day]} ${hourLabel(hour)} · ${text}${now ? ' · now' : ''}`;
  })();
  const summary = `Weekday mornings and afternoons are busiest; the peak is ${weekdayNames[peak.day]} at ${hourLabel(
    peak.hour,
  )} with ${counted(peak.value, 'event')}. The rest of this week has no data yet.`;

  const bracket = (() => {
    const x0 = left + nowCell.hour * pitch - 2.5;
    const y0 = top + nowCell.day * pitch - 2.5;
    const x1 = x0 + cell + 4;
    const y1 = y0 + cell + 4;
    const arm = Math.min(4, cell / 2);
    return [
      `M${x0} ${y0 + arm}V${y0}H${x0 + arm}`,
      `M${x1 - arm} ${y0}H${x1}V${y0 + arm}`,
      `M${x0} ${y1 - arm}V${y1}H${x0 + arm}`,
      `M${x1 - arm} ${y1}H${x1}V${y1 - arm}`,
    ].join('');
  })();

  return (
    <ChartFrame
      kind="heatmap"
      series="events.by_hour"
      scale="this week"
      title="Events per hour"
      summary={summary}
      readout={readout}
      unit="events"
      announcement={inspection.announcement}
      table={compact ? undefined : table}
      drawing={drawing}
      drawingLabel="Loading events per hour"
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
          {drawing && (
            <g
              data-zao-slot="chart-drawing"
              className="chart-structure"
              stroke="var(--zao-color-border-default)"
            >
              {weekdays.map((name, day) =>
                Array.from({ length: 24 }, (_, hour) => (
                  <rect
                    key={`${name}-${hour}`}
                    x={left + hour * pitch + 0.5}
                    y={top + day * pitch + 0.5}
                    width={cell - 1}
                    height={cell - 1}
                  />
                )),
              )}
              {activitySteps.map((bound, step) => (
                <rect
                  key={bound}
                  x={left + step * legendStep + 0.5}
                  y={legendY - 8.5}
                  width="9"
                  height="9"
                />
              ))}
            </g>
          )}
          {!drawing && (
            <>
              {weekdays.map((name, day) =>
                // Below 14px rows, label every other day so caption text never overlaps.
                pitch < 14 && day % 2 === 1 ? null : (
                  <ChartLabel
                    key={name}
                    x={left - 8}
                    y={top + day * pitch + cell / 2 + 4}
                    anchor="end"
                    strong={active !== null && Math.floor(active / 24) === day}
                  >
                    {name}
                  </ChartLabel>
                ),
              )}
              {values.map((row, day) =>
                row.map((value, hour) => {
                  const x = left + hour * pitch;
                  const y = top + day * pitch;
                  if (value === null || isFutureCell(day, hour)) {
                    return (
                      <rect
                        key={`${day}-${hour}`}
                        data-zao-slot="chart-unknown"
                        data-chart-fill
                        x={Math.round(x + cell / 2 - 1)}
                        y={Math.round(y + cell / 2 - 1)}
                        width="2"
                        height="2"
                        fill="var(--zao-color-fg-muted)"
                      />
                    );
                  }
                  return (
                    <rect
                      key={`${day}-${hour}`}
                      data-zao-slot="chart-mark"
                      data-step={activityStep(value)}
                      x={x}
                      y={y}
                      width={cell}
                      height={cell}
                      fill={ramp[activityStep(value)]}
                    />
                  );
                }),
              )}
              {active !== null && (
                <rect
                  data-zao-slot="chart-guide"
                  data-chart-ink="data"
                  x={crisp(left + (active % 24) * pitch - 2)}
                  y={crisp(top + Math.floor(active / 24) * pitch - 2)}
                  width={cell + 3}
                  height={cell + 3}
                  fill="none"
                  stroke="var(--zao-color-fg-default)"
                  strokeWidth="1"
                />
              )}
              <path
                data-zao-slot="chart-accent"
                className="chart-accent-stroke"
                d={bracket}
                fill="none"
                stroke="var(--zao-color-fg-default)"
                strokeWidth="1.5"
              />
              {/* The inspected cell is registered on both scales (Dec 18): its weekday and its
                  hour step to ink. An hour between the printed ones is written in at its own
                  column, and a printed hour it would crowd gives way while it is read. */}
              {[0, 6, 12, 18].map((hour) =>
                activeHour !== null &&
                activeHour !== hour &&
                Math.abs(activeHour - hour) < 3 ? null : (
                  <ChartLabel
                    key={hour}
                    x={left + hour * pitch}
                    y={gridBottom + 14}
                    anchor="start"
                    strong={activeHour === hour}
                  >
                    {String(hour).padStart(2, '0')}
                  </ChartLabel>
                ),
              )}
              {activeHour !== null && activeHour % 6 !== 0 && (
                <ChartLabel x={left + activeHour * pitch} y={gridBottom + 14} anchor="start" strong>
                  {String(activeHour).padStart(2, '0')}
                </ChartLabel>
              )}
              <g data-zao-slot="chart-legend">
                {activitySteps.map((bound, step) => (
                  <g key={bound}>
                    <rect
                      x={left + step * legendStep}
                      y={legendY - 9}
                      width="10"
                      height="10"
                      fill={ramp[step]}
                    />
                    <ChartLabel x={left + step * legendStep + 14} y={legendY} anchor="start">
                      {step === activitySteps.length - 1 ? `${bound}+` : bound}
                    </ChartLabel>
                  </g>
                ))}
                <g
                  transform={
                    wrapLegend
                      ? `translate(${left} ${legendY + 20})`
                      : `translate(${left + legendStep * 5 + 4} ${legendY})`
                  }
                >
                  <rect
                    data-chart-fill
                    x="4"
                    y="-5"
                    width="2"
                    height="2"
                    fill="var(--zao-color-fg-muted)"
                  />
                  <ChartLabel x={14} y={0} anchor="start">
                    no data yet
                  </ChartLabel>
                </g>
              </g>
            </>
          )}
        </svg>
        {!drawing && (
          <ChartInspector
            inspection={inspection}
            data={data}
            width={width}
            height={gridBottom}
            name="events per hour"
            columns={24}
            nearest="box"
          />
        )}
      </div>
    </ChartFrame>
  );
}
