import { useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import type { DroidProfile } from '../types/osudroid';
import { formatNumber, formatPercent, pluralize } from '../lib/format';
import { JUDGEMENT_KEYS, getJudgementProfile, type JudgementKey } from '../lib/insights';
import { clamp } from '../lib/skills';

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

  // Selection defaults to the most common judgement, so the readout is useful
  // before anyone touches the bar.
  const [selected, setSelected] = useState<JudgementKey | null>(null);
  const selectedIndex = Math.max(
    0,
    selected === null ? seen.indexOf(mostCommon(seen, judgements.counts)) : seen.indexOf(selected),
  );
  const active = seen[selectedIndex];

  const selectFromClientX = (clientX: number, element: HTMLDivElement) => {
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || seen.length === 0) return;
    const ratio = clamp((clientX - rect.left) / rect.width, 0, 0.9999);
    let running = 0;
    for (let index = 0; index < seen.length; index += 1) {
      const key = seen[index];
      if (key === undefined) continue;
      running += judgements.shares[key];
      if (ratio < running) {
        setSelected(key);
        return;
      }
    }
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' || event.pressure > 0) {
      selectFromClientX(event.clientX, event.currentTarget);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    let next: number | null = null;
    if (event.key === 'ArrowLeft') next = Math.max(0, selectedIndex - 1);
    if (event.key === 'ArrowRight') next = Math.min(seen.length - 1, selectedIndex + 1);
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = seen.length - 1;
    if (next === null) return;
    event.preventDefault();
    const key = seen[next];
    if (key) setSelected(key);
  };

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
          {/* The bar itself is decoration: every number lives in the legend
              buttons below, which are the real touch targets. */}
          <div
            className="judgement-bar"
            role="slider"
            tabIndex={0}
            aria-label="Hit judgement share bar"
            aria-orientation="horizontal"
            aria-valuemin={1}
            aria-valuemax={seen.length}
            aria-valuenow={selectedIndex + 1}
            aria-valuetext={
              active
                ? `${JUDGEMENT_LABELS[active]}, ${formatNumber(judgements.counts[active])} hits, ${formatPercent(judgements.shares[active], 1)}`
                : undefined
            }
            onPointerMove={handlePointerMove}
            onPointerDown={(event) => selectFromClientX(event.clientX, event.currentTarget)}
            onKeyDown={handleKeyDown}
          >
            {seen.map((key, index) => (
              <span
                key={key}
                className={index === selectedIndex ? 'is-active' : undefined}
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
                <button
                  type="button"
                  className={`judgement-legend__row${key === active ? ' is-active' : ''}`}
                  aria-pressed={key === active}
                  onClick={() => setSelected(key)}
                >
                  <i style={{ backgroundColor: JUDGEMENT_COLORS[key] }} aria-hidden="true" />
                  <span className="judgement-legend__name">{JUDGEMENT_LABELS[key]}</span>
                  <span className="judgement-legend__count">
                    {formatNumber(judgements.counts[key])}
                  </span>
                  <span className="judgement-legend__share">
                    {formatPercent(judgements.shares[key], 0)}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {active ? (
            <p className="chart-readout" aria-live="polite">
              <strong>{JUDGEMENT_LABELS[active]}</strong>
              <span>{formatNumber(judgements.counts[active])} hits</span>
              <span>{formatPercent(judgements.shares[active], 1)} of all judgements</span>
            </p>
          ) : null}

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

function mostCommon(keys: JudgementKey[], counts: Record<JudgementKey, number>): JudgementKey {
  let best = keys[0];
  let bestCount = -1;
  for (const key of keys) {
    const count = counts[key];
    if (count > bestCount) {
      best = key;
      bestCount = count;
    }
  }
  return best ?? 'perfect';
}
