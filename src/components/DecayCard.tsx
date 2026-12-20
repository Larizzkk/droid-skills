import { useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import type { DroidProfile } from '../types/osudroid';
import { formatDecimal, formatPercent } from '../lib/format';
import { getPpDecay } from '../lib/insights';
import { clamp } from '../lib/skills';

interface DecayCardProps {
  profile: DroidProfile;
}

export function DecayCard({ profile }: DecayCardProps) {
  const decay = getPpDecay(profile.Top50Plays);
  const maxPp = decay.points[0]?.pp ?? 0;
  const worstPlay = decay.points[decay.points.length - 1];
  const pointCount = decay.points.length;

  // The scrub stays parked on the best play until someone touches the chart,
  // so the readout never starts empty.
  const [activeIndex, setActiveIndex] = useState(0);
  const active = decay.points[Math.min(activeIndex, Math.max(0, pointCount - 1))];

  const selectFromClientX = (clientX: number, element: HTMLDivElement) => {
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || pointCount === 0) return;
    const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
    setActiveIndex(Math.round(ratio * (pointCount - 1)));
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' || event.pressure > 0) {
      selectFromClientX(event.clientX, event.currentTarget);
    }
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    selectFromClientX(event.clientX, event.currentTarget);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    let next: number | null = null;
    if (event.key === 'ArrowLeft') next = Math.max(0, activeIndex - 1);
    if (event.key === 'ArrowRight') next = Math.min(pointCount - 1, activeIndex + 1);
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = pointCount - 1;
    if (next === null) return;
    event.preventDefault();
    setActiveIndex(next);
  };

  return (
    <article className="panel decay-card" aria-labelledby="decay-title">
      <div className="panel-head">
        <div>
          <h3 id="decay-title">PP decay</h3>
          <p className="panel-sub">
            Every rated top play, best first, and how fast the pool drains.
          </p>
        </div>
        <span className="panel-note">{decay.points.length} rated</span>
      </div>

      {decay.points.length === 0 ? (
        <div className="chart-empty">
          <p>No rated top plays yet.</p>
          <span>PP values appear once a score in the top 50 awards performance points.</span>
        </div>
      ) : (
        <>
          <ul className="decay-stats">
            <li>
              <span>Top 1</span>
              <strong>{formatPercent(decay.top1, 0)}</strong>
            </li>
            <li>
              <span>Top 5</span>
              <strong>{formatPercent(decay.top5, 0)}</strong>
            </li>
            <li>
              <span>Top 10</span>
              <strong>{formatPercent(decay.top10, 0)}</strong>
            </li>
            <li>
              <span>Top 25</span>
              <strong>{formatPercent(decay.top25, 0)}</strong>
            </li>
          </ul>

          <div
            className="decay-chart"
            role="slider"
            tabIndex={0}
            aria-label={`PP by rank. ${formatDecimal(decay.points[0]?.pp)} pp at rank 1 down to ${formatDecimal(worstPlay?.pp)} pp at rank ${worstPlay?.rank}. Drag or use arrow keys to inspect a bar.`}
            aria-orientation="horizontal"
            aria-valuemin={1}
            aria-valuemax={pointCount}
            aria-valuenow={(active?.rank ?? 1)}
            aria-valuetext={
              active
                ? `Rank ${active.rank}, ${formatDecimal(active.pp)} pp, ${formatPercent(active.share, 1)} of the pool`
                : undefined
            }
            onPointerMove={handlePointerMove}
            onPointerDown={handlePointerDown}
            onKeyDown={handleKeyDown}
          >
            {decay.points.map((point, index) => (
              <span
                key={point.rank}
                className={`decay-bar${index === activeIndex ? ' is-active' : ''}`}
                style={{
                  height: `${Math.max(3, (point.pp / maxPp) * 100)}%`,
                  animationDelay: `${Math.min(point.rank * 8, 400)}ms`,
                }}
              />
            ))}
          </div>

          {/* One line that follows the finger: the bar under the cursor spelled out. */}
          <p className="chart-readout" aria-live="polite">
            {active ? (
              <>
                <strong>Rank #{active.rank}</strong>
                <span>{formatDecimal(active.pp)} pp</span>
                <span>{formatPercent(active.share, 1)} of the pool</span>
                <span>{formatPercent(active.cumulative, 0)} cumulative</span>
              </>
            ) : null}
          </p>

          <p className="decay-note">
            Pool {formatDecimal(decay.total)} pp · average {formatDecimal(decay.average)} pp ·
            median {formatDecimal(decay.median)} pp.
          </p>
        </>
      )}
    </article>
  );
}
