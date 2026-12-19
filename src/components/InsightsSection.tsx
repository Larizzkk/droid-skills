import type { DroidProfile } from '../types/osudroid';
import { FAMILY_COLORS } from '../lib/charts';
import { formatDate, formatDecimal, formatNumber, formatPercent, pluralize } from '../lib/format';
import {
  JUDGEMENT_KEYS,
  freshnessLabel,
  getActivityProfile,
  getJudgementProfile,
  getPpDecay,
  type JudgementKey,
} from '../lib/insights';

interface InsightsSectionProps {
  profile: DroidProfile;
}

const JUDGEMENT_LABELS: Record<JudgementKey, string> = {
  geki: 'Rainbow 300',
  perfect: '300',
  katu: '200',
  good: '100',
  bad: '50',
  miss: 'Miss',
};

const JUDGEMENT_COLORS: Record<JudgementKey, string> = {
  geki: '#f9a8d4',
  perfect: '#5eead4',
  katu: '#7aa2ff',
  good: '#c4b5fd',
  bad: '#fb923c',
  miss: '#fb7185',
};

function familyLabel(family: string): string {
  if (family === 'none') return 'No mods';
  return `${family.charAt(0).toUpperCase()}${family.slice(1)}`;
}

function rateLabel(rate: number): string {
  return `×${Number(rate.toFixed(2))}`;
}

export function InsightsSection({ profile }: InsightsSectionProps) {
  const judgements = getJudgementProfile(profile.Top50Plays);
  const decay = getPpDecay(profile.Top50Plays);
  const activity = getActivityProfile(profile);

  const seenJudgements = JUDGEMENT_KEYS.filter((key) => judgements.counts[key] > 0);
  const maxPp = decay.points[0]?.pp ?? 0;
  const bestPlay = decay.points[0];
  const worstPlay = decay.points[decay.points.length - 1];

  return (
    <section id="insights" className="section reveal" aria-labelledby="insights-title">
      <div className="section-head">
        <h2 id="insights-title">Play patterns</h2>
        <p>
          What the judgement counters, the PP pool and the recent window say about how these plays
          were made.
        </p>
      </div>

      <div className="insights-layout">
        <article className="panel decay-card" aria-labelledby="decay-title">
          <div className="panel-head">
            <div>
              <h3 id="decay-title">PP decay</h3>
              <p className="panel-sub">Every rated top play, best first, and how fast the pool drains.</p>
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

        <article className="panel judgement-card" aria-labelledby="judgement-title">
          <div className="panel-head">
            <div>
              <h3 id="judgement-title">Hit breakdown</h3>
              <p className="panel-sub">Judgement counters summed across the top 50.</p>
            </div>
            <span className="panel-note">
              {judgements.scores} {pluralize(judgements.scores, 'play', 'plays')} with data
            </span>
          </div>

          {seenJudgements.length === 0 ? (
            <div className="chart-empty">
              <p>No judgement counters yet.</p>
              <span>They show up as soon as the top plays report hit results.</span>
            </div>
          ) : (
            <>
              <div
                className="judgement-bar"
                role="img"
                aria-label={seenJudgements
                  .map(
                    (key) =>
                      `${JUDGEMENT_LABELS[key]} ${formatPercent(judgements.shares[key], 0)}`,
                  )
                  .join(', ')}
              >
                {seenJudgements.map((key, index) => (
                  <span
                    key={key}
                    style={{
                      width: `${judgements.shares[key] * 100}%`,
                      backgroundColor: JUDGEMENT_COLORS[key],
                      animationDelay: `${index * 60}ms`,
                    }}
                  />
                ))}
              </div>

              <ul className="judgement-legend">
                {seenJudgements.map((key) => (
                  <li key={key}>
                    <i style={{ backgroundColor: JUDGEMENT_COLORS[key] }} aria-hidden="true" />
                    <span className="judgement-legend__name">{JUDGEMENT_LABELS[key]}</span>
                    <span className="judgement-legend__count">{formatNumber(judgements.counts[key])}</span>
                    <span className="judgement-legend__share">
                      {formatPercent(judgements.shares[key], 0)}
                    </span>
                  </li>
                ))}
              </ul>

              <dl className="ratio-grid">
                <div>
                  <dt>Clean hits</dt>
                  <dd>{formatPercent(judgements.hitRatio, 0)}</dd>
                </div>
                <div>
                  <dt>Misses</dt>
                  <dd>{formatPercent(judgements.missRatio)}</dd>
                </div>
                <div>
                  <dt>50s</dt>
                  <dd>{formatPercent(judgements.badRatio)}</dd>
                </div>
                <div>
                  <dt>No-miss runs</dt>
                  <dd>{formatPercent(judgements.comboRatio, 0)}</dd>
                </div>
              </dl>

              <p className="judgement-note">
                Average combo {formatNumber(Math.round(judgements.averageCombo))}x over{' '}
                {judgements.scores} {pluralize(judgements.scores, 'score', 'scores')}.
              </p>
            </>
          )}
        </article>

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
      </div>
    </section>
  );
}
