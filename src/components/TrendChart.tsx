import { useState } from 'react';
import type { AccuracyPoint } from '../lib/charts';
import { formatDate, formatDecimal, formatPercent } from '../lib/format';
import { TrendPlot } from './TrendPlot';

interface TrendChartProps {
  points: AccuracyPoint[];
}

export function TrendChart({ points }: TrendChartProps) {
  const [pickedIndex, setPickedIndex] = useState<number | null>(null);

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

  const selectedIndex =
    pickedIndex !== null && pickedIndex >= 0 && pickedIndex < points.length
      ? pickedIndex
      : points.length - 1;
  const active = points[selectedIndex] ?? points[points.length - 1];
  if (!active) return null;

  const average = points.reduce((sum, point) => sum + point.accuracy, 0) / points.length;
  const best = Math.max(...points.map((point) => point.accuracy));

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
        <TrendPlot points={points} selectedIndex={selectedIndex} onSelect={setPickedIndex} />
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
