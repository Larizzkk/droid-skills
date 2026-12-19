import { useRef } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { niceDomain, type AccuracyPoint } from '../lib/charts';
import { formatDate, formatPercent } from '../lib/format';
import { clamp } from '../lib/skills';

interface TrendPlotProps {
  points: AccuracyPoint[];
  /** The point the cursor sits on, as an index into `points`. */
  selectedIndex: number;
  /** Called with the new index, or null when the pointer leaves the chart. */
  onSelect: (index: number | null) => void;
}

const VIEW_W = 600;
const VIEW_H = 310;
const MARGIN = { top: 20, right: 16, bottom: 36, left: 58 };
const PLOT_W = VIEW_W - MARGIN.left - MARGIN.right;
const PLOT_H = VIEW_H - MARGIN.top - MARGIN.bottom;

export function TrendPlot({ points, selectedIndex, onSelect }: TrendPlotProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  const domain = niceDomain(points.map((point) => point.accuracy));
  const span = domain.max - domain.min;
  const xFor = (index: number) =>
    points.length === 1
      ? MARGIN.left + PLOT_W / 2
      : MARGIN.left + (index / (points.length - 1)) * PLOT_W;
  const yFor = (accuracy: number) =>
    MARGIN.top + (1 - (accuracy - domain.min) / span) * PLOT_H;

  const active = points[selectedIndex] ?? points[points.length - 1];
  if (!active) return null;

  const linePath = points
    .map(
      (point, index) =>
        `${index === 0 ? 'M' : 'L'} ${xFor(index).toFixed(2)} ${yFor(point.accuracy).toFixed(2)}`,
    )
    .join(' ');
  const areaPath =
    points.length > 1
      ? `${linePath} L ${xFor(points.length - 1).toFixed(2)} ${(MARGIN.top + PLOT_H).toFixed(2)} L ${xFor(0).toFixed(2)} ${(MARGIN.top + PLOT_H).toFixed(2)} Z`
      : '';

  const ticks = Array.from({ length: 4 }, (_, index) => {
    const value = domain.min + (span * index) / 3;
    return { value, y: yFor(value) };
  });
  const average = points.reduce((sum, point) => sum + point.accuracy, 0) / points.length;
  const averageY = yFor(average);

  const xLabelIndices =
    points.length === 1
      ? [0]
      : points.length === 2
        ? [0, 1]
        : [0, Math.floor((points.length - 1) / 2), points.length - 1];

  const activeX = xFor(selectedIndex);
  const activeY = yFor(active.accuracy);

  const selectFromClientX = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg || points.length === 0) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((clientX - rect.left) / rect.width) * VIEW_W;
    const ratio = clamp((svgX - MARGIN.left) / PLOT_W, 0, 1);
    onSelect(Math.round(ratio * (points.length - 1)));
  };

  const handlePointerMove = (event: PointerEvent<SVGSVGElement>) => {
    if (event.pointerType === 'mouse' || event.pressure > 0) selectFromClientX(event.clientX);
  };

  const handlePointerDown = (event: PointerEvent<SVGSVGElement>) => {
    selectFromClientX(event.clientX);
  };

  const handleKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    let next: number | null = null;
    if (event.key === 'ArrowLeft') next = Math.max(0, selectedIndex - 1);
    if (event.key === 'ArrowRight') next = Math.min(points.length - 1, selectedIndex + 1);
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = points.length - 1;
    if (next === null) return;
    event.preventDefault();
    onSelect(next);
  };

  return (
    <svg
      ref={svgRef}
      className="trend-chart__svg"
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role="slider"
      tabIndex={0}
      aria-label="Accuracy chart for recent plays"
      aria-orientation="horizontal"
      aria-valuemin={1}
      aria-valuemax={points.length}
      aria-valuenow={selectedIndex + 1}
      aria-valuetext={`${formatPercent(active.accuracy)}. ${active.label}. ${formatDate(active.date)}`}
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') onSelect(null);
      }}
      onKeyDown={handleKeyDown}
    >
      <defs>
        <linearGradient id="trend-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7aa2ff" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#7aa2ff" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      <g aria-hidden="true">
        {ticks.map((tick) => (
          <g key={tick.value}>
            <line
              x1={MARGIN.left}
              x2={MARGIN.left + PLOT_W}
              y1={tick.y}
              y2={tick.y}
              className="trend-chart__grid"
            />
            <text
              x={MARGIN.left - 10}
              y={tick.y + 6}
              textAnchor="end"
              className="trend-chart__tick"
            >
              {formatPercent(tick.value, 0)}
            </text>
          </g>
        ))}

        <line
          x1={MARGIN.left}
          x2={MARGIN.left + PLOT_W}
          y1={averageY}
          y2={averageY}
          className="trend-chart__average"
        />

        {xLabelIndices.map((index) => {
          const point = points[index];
          if (!point) return null;
          return (
            <text
              key={index}
              x={xFor(index)}
              y={VIEW_H - 10}
              textAnchor={index === 0 ? 'start' : index === points.length - 1 ? 'end' : 'middle'}
              className="trend-chart__xlabel"
            >
              {formatDate(point.date)}
            </text>
          );
        })}

        {areaPath ? (
          <path d={areaPath} fill="url(#trend-area)" className="trend-chart__area" />
        ) : null}
        {points.length > 1 ? <path d={linePath} pathLength={1} className="trend-chart__line" /> : null}

        {points.length <= 25
          ? points.map((point, index) => (
              <circle
                key={point.index}
                cx={xFor(index)}
                cy={yFor(point.accuracy)}
                r="2.6"
                className="trend-chart__point"
              />
            ))
          : null}

        <line
          x1={activeX}
          x2={activeX}
          y1={MARGIN.top}
          y2={MARGIN.top + PLOT_H}
          className="trend-chart__cursor"
        />
        <circle cx={activeX} cy={activeY} r="12" className="trend-chart__active-halo" />
        <circle cx={activeX} cy={activeY} r="6" className="trend-chart__active-dot" />
      </g>
    </svg>
  );
}
