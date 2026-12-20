import { useState } from 'react';
import type { GradeSegment } from '../lib/charts';
import { formatPercent, pluralize } from '../lib/format';

interface GradeDonutProps {
  segments: GradeSegment[];
  top5Share: number;
}

const SIZE = 220;
const CENTER = SIZE / 2;
const RADIUS = 82;
const STROKE = 24;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function GradeDonut({ segments, top5Share }: GradeDonutProps) {
  const total = segments.reduce((sum, segment) => sum + segment.count, 0);
  const [selected, setSelected] = useState<string | null>(null);

  if (total === 0) {
    return (
      <article className="panel donut-card" aria-labelledby="grades-title">
        <div className="panel-head">
          <div>
            <h3 id="grades-title">Grade mix in the top 50</h3>
            <p className="panel-sub">Grades across your best scores.</p>
          </div>
        </div>
        <div className="chart-empty">
          <p>No grades yet.</p>
          <span>They appear once the profile has at least one score in the top 50.</span>
        </div>
      </article>
    );
  }

  const active = segments.find((segment) => segment.grade === selected) ?? null;
  const gap = segments.length > 1 ? 3 : 0;
  const arcs = segments
    .reduce<{
      items: Array<{ segment: GradeSegment; dashOffset: number; length: number }>;
      offset: number;
    }>(
      (state, segment) => {
        const rawLength = segment.share * CIRCUMFERENCE;
        const length = Math.max(0.8, rawLength - gap);
        return {
          items: [...state.items, { segment, dashOffset: -state.offset, length }],
          offset: state.offset + rawLength,
        };
      },
      { items: [], offset: 0 },
    )
    .items;

  return (
    <article className="panel donut-card" aria-labelledby="grades-title">
      <div className="panel-head">
        <div>
          <h3 id="grades-title">Grade mix in the top 50</h3>
          <p className="panel-sub">Grades across your best scores.</p>
        </div>
      </div>

      <div className="donut-layout">
        <div className="donut-chart">
          {/* The ring is a picture; the legend rows underneath are the buttons
              that carry the same numbers for keyboards and screen readers. */}
          <svg viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
            <circle
              cx={CENTER}
              cy={CENTER}
              r={RADIUS}
              fill="none"
              stroke="#18181f"
              strokeWidth={STROKE}
            />
            {arcs.map(({ segment, dashOffset, length }, index) => (
              <circle
                key={segment.grade}
                cx={CENTER}
                cy={CENTER}
                r={RADIUS}
                fill="none"
                stroke={segment.color}
                strokeWidth={STROKE}
                strokeDasharray={`${length} ${CIRCUMFERENCE - length}`}
                strokeDashoffset={dashOffset}
                transform={`rotate(-90 ${CENTER} ${CENTER})`}
                className={`donut-chart__arc${segment.grade === active?.grade ? ' is-active' : ''}`}
                style={{ animationDelay: `${index * 90}ms` }}
                onClick={() =>
                  setSelected((current) => (current === segment.grade ? null : segment.grade))
                }
              >
                <title>
                  {segment.grade}: {segment.count}
                </title>
              </circle>
            ))}
            <text x={CENTER} y={CENTER - 2} textAnchor="middle" className="donut-chart__total">
              {active ? active.grade : total}
            </text>
            <text x={CENTER} y={CENTER + 22} textAnchor="middle" className="donut-chart__label">
              {active
                ? `${formatPercent(active.share, 0)} of plays`
                : pluralize(total, 'play', 'plays')}
            </text>
          </svg>
        </div>

        <ul className="grade-legend" aria-label="Grades and counts">
          {segments.map((segment) => (
            <li key={segment.grade}>
              <button
                type="button"
                className={`grade-legend__row${segment.grade === active?.grade ? ' is-active' : ''}`}
                aria-pressed={segment.grade === active?.grade}
                onClick={() =>
                  setSelected((current) => (current === segment.grade ? null : segment.grade))
                }
              >
                <span
                  className="grade-legend__dot"
                  style={{ backgroundColor: segment.color }}
                  aria-hidden="true"
                />
                <span className="grade-legend__grade">{segment.grade}</span>
                <span className="grade-legend__count">{segment.count}</span>
                <span className="grade-legend__share">{formatPercent(segment.share, 0)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <p className="chart-readout" aria-live="polite">
        {active ? (
          <>
            <strong>{active.grade}</strong>
            <span>
              {active.count} {pluralize(active.count, 'play', 'plays')}
            </span>
            <span>{formatPercent(active.share, 1)} of the top 50</span>
          </>
        ) : (
          <span className="chart-readout__hint">Tap a slice or a grade row to inspect it.</span>
        )}
      </p>

      <p className="donut-note">
        The top 5 plays supply <strong>{formatPercent(top5Share, 0)}</strong> of the PP inside the
        top 50. A high share means a few peak scores carry the total.
      </p>
    </article>
  );
}
