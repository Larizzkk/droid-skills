import type { DroidProfile } from '../types/osudroid';
import { formatNumber, formatPercent, pluralize } from '../lib/format';
import { JUDGEMENT_KEYS, getJudgementProfile, type JudgementKey } from '../lib/insights';

interface JudgementCardProps {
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

export function JudgementCard({ profile }: JudgementCardProps) {
  const judgements = getJudgementProfile(profile.Top50Plays);
  const seen = JUDGEMENT_KEYS.filter((key) => judgements.counts[key] > 0);

  return (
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

      {seen.length === 0 ? (
        <div className="chart-empty">
          <p>No judgement counters yet.</p>
          <span>They show up as soon as the top plays report hit results.</span>
        </div>
      ) : (
        <>
          <div
            className="judgement-bar"
            role="img"
            aria-label={seen
              .map(
                (key) => `${JUDGEMENT_LABELS[key]} ${formatPercent(judgements.shares[key], 0)}`,
              )
              .join(', ')}
          >
            {seen.map((key, index) => (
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
            {seen.map((key) => (
              <li key={key}>
                <i style={{ backgroundColor: JUDGEMENT_COLORS[key] }} aria-hidden="true" />
                <span className="judgement-legend__name">{JUDGEMENT_LABELS[key]}</span>
                <span className="judgement-legend__count">
                  {formatNumber(judgements.counts[key])}
                </span>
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
  );
}
