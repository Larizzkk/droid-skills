import { useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import type { AccuracyPoint } from '../lib/charts';
import { formatDate, formatDecimal, formatPercent } from '../lib/format';
import { clamp } from '../lib/skills';

interface TrendChartProps {
  points: AccuracyPoint[];
}

const VIEW_W = 600;
const VIEW_H = 310;
const MARGIN = { top: 20, right: 16, bottom: 36, left: 58 };
const PLOT_W = VIEW_W - MARGIN.left - MARGIN.right;
const PLOT_H = VIEW_H - MARGIN.top - MARGIN.bottom;

function niceDomain(values: number[]): { min: number; max: number } {
  if (values.length === 0) return { min: 0.8, max: 1 };
  const low = Math.min(...values);
  const high = Math.max(...values);
  const pad = Math.max(0.0125, (high - low) * 0.2);
  let min = Math.max(0, Math.floor((low - pad) * 100) / 100);
  let max = Math.min(1, Math.ceil((high + pad) * 100) / 100);

  if (max - min < 0.04) {
    const middle = (max + min) / 2;
    min = Math.max(0, middle - 0.02);
    max = Math.min(1, middle + 0.02);
    if (max - min < 0.04) {
      if (min === 0) max = 0.04;
      else min = Math.max(0, max - 0.04);
    }
  }

  return { min, max };
}

export function TrendChart({ points }: TrendChartProps) {
  const [pickedIndex, setPickedIndex] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  if (points.length === 0) {
    return (
      <article className="panel chart-card" aria-labelledby="trend-title">
        <div className="panel-head">
          <div>
            <h3 id="trend-title">Accuracy over recent plays</h3>
            <p className="panel-sub">The last 50 scores from the profile.</p>
          </div>
        </div>
        <div className="chart-empty">
          <p>No accuracy data in the recent plays yet.</p>
          <span>Play a map and refresh the profile to draw this chart.</span>
        </div>
      </article>
    );
  }

  const domain = niceDomain(points.map((point) => point.accuracy));
  const span = domain.max - domain.min;
  const xFor = (index: number) =>
    points.length === 1
      ? MARGIN.left + PLOT_W / 2
      : MARGIN.left + (index / (points.length - 1)) * PLOT_W;
  const yFor = (accuracy: number) =>
    MARGIN.top + (1 - (accuracy - domain.min) / span) * PLOT_H;

  const selectedIndex =
    pickedIndex !== null && pickedIndex >= 0 && pickedIndex < points.length
      ? pickedIndex
      : points.length - 1;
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
  const best = Math.max(...points.map((point) => point.accuracy));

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
    setPickedIndex(Math.round(ratio * (points.length - 1)));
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
    setPickedIndex(next);
  };

  return (
    <article className="panel chart-card" aria-labelledby="trend-title">
      <div className="panel-head chart-card__head">
        <div>
          <h3 id="trend-title">Accuracy over recent plays</h3>
          <p className="panel-sub">Click the chart or use the left and right arrows.</p>
        </div>
        <dl className="chart-summary">
          <div>
            <dt>Average</dt>
            <dd>{formatPercent(average, 0)}</dd>
          </div>
          <div>
            <dt>Best</dt>
            <dd>{formatPercent(best, 0)}</dd>
          </div>
          <div>
            <dt>Plays</dt>
            <dd>{points.length}</dd>
          </div>
        </dl>
      </div>

      <div className="trend-chart">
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
            if (event.pointerType === 'mouse') setPickedIndex(null);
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
                <text x={MARGIN.left - 10} y={tick.y + 6} textAnchor="end" className="trend-chart__tick">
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

            {areaPath ? <path d={areaPath} fill="url(#trend-area)" className="trend-chart__area" /> : null}
            {points.length > 1 ? (
              <path d={linePath} pathLength={1} className="trend-chart__line" />
            ) : null}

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
      </div>

      <div className="trend-readout">
        <div className="trend-readout__accuracy">
          <strong>{formatPercent(active.accuracy)}</strong>
          <span>accuracy</span>
        </div>
        <div className="trend-readout__meta">
          <p className="trend-readout__map">{active.label}</p>
          <p className="trend-readout__sub">
            {formatDate(active.date)}, {formatDecimal(active.pp)} pp, grade {active.rank}
          </p>
        </div>
      </div>
    </article>
  );
}
