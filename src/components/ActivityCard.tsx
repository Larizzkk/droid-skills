import type { DroidProfile } from '../types/osudroid';
import { formatDate, formatDecimal, formatNumber, formatPercent, pluralize } from '../lib/format';
import { getActivityProfile, freshnessLabel } from '../lib/insights';
import { FAMILY_COLORS } from '../lib/charts';

interface ActivityCardProps {
  profile: DroidProfile;
}

function familyLabel(family: string): string {
  if (family === 'none') return 'No mods';
  return `${family.charAt(0).toUpperCase()}${family.slice(1)}`;
}

function rateLabel(rate: number): string {
  return `×${Number(rate.toFixed(2))}`;
}

export function ActivityCard({ profile }: ActivityCardProps) {
  const activity = getActivityProfile(profile);

  return (
    <article className="panel activity-card" aria-labelledby="activity-title">
      <div className="panel-head">
        <div>
          <h3 id="activity-title">Activity</h3>
          <p className="panel-sub">The recent 50 scores measured against the top 50.</p>
        </div>
        <span className={`freshness freshness--${activity.freshness}`}>
          {freshnessLabel(activity.freshness)}
        </span>
      </div>

      <dl className="ratio-grid">
        <div>
          <dt>Recent window</dt>
          <dd>{formatNumber(activity.recent)}</dd>
        </div>
        <div>
          <dt>Reached top 50</dt>
          <dd>{formatNumber(activity.overlap)}</dd>
        </div>
        <div>
          <dt>Plays per week</dt>
          <dd>{activity.perWeek === null ? '—' : formatDecimal(activity.perWeek)}</dd>
        </div>
        <div>
          <dt>Last play</dt>
          <dd>{activity.lastPlayedAt ? formatDate(activity.lastPlayedAt) : '—'}</dd>
        </div>
      </dl>

      {activity.recent === 0 ? (
        <div className="chart-empty">
          <p>No recent scores in the window.</p>
          <span>Play a map and refresh the profile to fill this in.</span>
        </div>
      ) : (
        <>
          <div className="activity-block">
            <p className="activity-label">
              Effective clock
              {activity.windowDays !== null
                ? ` · ${formatNumber(Math.round(activity.windowDays))} day window`
                : ''}
            </p>
            <ul className="share-list">
              {activity.rates.map((rate, index) => (
                <li key={rate.rate}>
                  <span className="share-list__name">{rateLabel(rate.rate)}</span>
                  <span className="share-list__track" aria-hidden="true">
                    <i
                      style={{
                        width: `${rate.share * 100}%`,
                        animationDelay: `${index * 60}ms`,
                      }}
                    />
                  </span>
                  <span className="share-list__value">{formatPercent(rate.share, 0)}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="activity-block">
            <p className="activity-label">Mod families</p>
            <ul className="share-list">
              {activity.families.map((entry, index) => (
                <li key={entry.family}>
                  <span className="share-list__name">{familyLabel(entry.family)}</span>
                  <span className="share-list__track" aria-hidden="true">
                    <i
                      style={{
                        width: `${entry.share * 100}%`,
                        backgroundColor: FAMILY_COLORS[entry.family],
                        animationDelay: `${index * 60}ms`,
                      }}
                    />
                  </span>
                  <span className="share-list__value">{formatPercent(entry.share, 0)}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="activity-note">
            {activity.overlap} of the last {activity.recent}{' '}
            {pluralize(activity.recent, 'score', 'scores')} already sit in the top 50.
          </p>
        </>
      )}
    </article>
  );
}
