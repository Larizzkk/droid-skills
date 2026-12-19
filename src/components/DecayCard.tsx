import type { DroidProfile } from '../types/osudroid';
import { formatDecimal, formatPercent } from '../lib/format';
import { getPpDecay } from '../lib/insights';

interface DecayCardProps {
  profile: DroidProfile;
}

export function DecayCard({ profile }: DecayCardProps) {
  const decay = getPpDecay(profile.Top50Plays);
  const maxPp = decay.points[0]?.pp ?? 0;
  const bestPlay = decay.points[0];
  const worstPlay = decay.points[decay.points.length - 1];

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
            role="img"
            aria-label={`PP by rank. ${formatDecimal(bestPlay?.pp)} pp at rank 1 down to ${formatDecimal(worstPlay?.pp)} pp at rank ${worstPlay?.rank}.`}
          >
            {decay.points.map((point) => (
              <span
                key={point.rank}
                className="decay-bar"
                style={{
                  height: `${Math.max(3, (point.pp / maxPp) * 100)}%`,
                  animationDelay: `${Math.min(point.rank * 8, 400)}ms`,
                }}
              />
            ))}
          </div>

          <p className="decay-note">
            Pool {formatDecimal(decay.total)} pp · average {formatDecimal(decay.average)} pp ·
            median {formatDecimal(decay.median)} pp.
          </p>
        </>
      )}
    </article>
  );
}
