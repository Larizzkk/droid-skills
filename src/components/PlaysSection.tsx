import { useState } from 'react';
import type { DroidProfile } from '../types/osudroid';
import { FAMILY_COLORS, getModUsage } from '../lib/charts';
import { getChipFamily } from '../lib/mods';
import {
  DEFAULT_VISIBLE,
  FAMILY_OPTIONS,
  SORT_OPTIONS,
  buildRows,
  listLabel,
  sortLabel,
  type FamilyFilter,
  type SortKey,
} from '../lib/playFilters';
import { formatDate, formatDecimal, formatNumber, formatPercent } from '../lib/format';
import { ChevronDownIcon, InfoIcon } from './Icons';

interface PlaysSectionProps {
  profile: DroidProfile;
}

function ModChips({ chips }: { chips: string[] }) {
  if (chips.length === 0) {
    return <span className="mod-none">No mods</span>;
  }

  return (
    <span className="mod-chips">
      {chips.map((chip) => (
        <span key={chip} className={`mod-chip mod-chip--${getChipFamily(chip)}`}>
          {chip}
        </span>
      ))}
    </span>
  );
}

function GradeBadge({ grade, color }: { grade: string; color: string }) {
  return (
    <span className="grade-badge" style={{ color, borderColor: color }} aria-label={`Grade ${grade}`}>
      {grade}
    </span>
  );
}

export function PlaysSection({ profile }: PlaysSectionProps) {
  const [expanded, setExpanded] = useState(false);
  const [sort, setSort] = useState<SortKey>('pp');
  const [family, setFamily] = useState<FamilyFilter>('all');

  const plays = [...profile.Top50Plays].sort(
    (first, second) => (second.MapPP ?? 0) - (first.MapPP ?? 0),
  );
  const rows = buildRows(plays, sort, family);
  const visibleRows = expanded ? rows : rows.slice(0, DEFAULT_VISIBLE);
  const modUsage = getModUsage(plays).filter((mod) => mod.count > 0);
  const hiddenCount = Math.max(0, rows.length - DEFAULT_VISIBLE);
  const filtersOn = sort !== 'pp' || family !== 'all';

  const resetFilters = () => {
    setSort('pp');
    setFamily('all');
    setExpanded(false);
  };

  return (
    <section id="plays" className="section reveal" aria-labelledby="plays-title">
      <div className="section-head">
        <h2 id="plays-title">What builds the top 50</h2>
        <p>
          Your best scores by PP, with mods, accuracy, and combo exactly as the public osu!droid
          API returns them.
        </p>
      </div>

      {/* The outer check looks at the unfiltered list: a filter that removes
          every play should still leave the controls on screen. */}
      {plays.length === 0 ? (
        <div className="panel empty-panel">
          <span className="empty-panel__icon" aria-hidden="true">
            <InfoIcon size={24} />
          </span>
          <div>
            <h3>No top plays yet</h3>
            <p>Play a map that awards PP and refresh the profile. The list will fill in here.</p>
          </div>
        </div>
      ) : (
        <>
          <div className="panel mods-card">
            <div className="panel-head">
              <div>
                <h3>Mods in the top 50</h3>
                <p className="panel-sub">
                  A score can count toward several mods. Plays without mods are not listed.
                </p>
              </div>
              <span className="panel-note">
                {rows.length} {rows.length === 1 ? 'play' : 'plays'}
              </span>
            </div>

            {modUsage.length === 0 ? (
              <p className="mods-empty">No top-50 plays used mods.</p>
            ) : (
              <ul className="mod-usage" aria-label="Mod usage in the top 50">
                {modUsage.map((mod) => {
                  const family = getChipFamily(mod.name);
                  const color = FAMILY_COLORS[family];
                  return (
                    <li key={mod.name} className="mod-usage__item">
                      <div className="mod-usage__top">
                        <span className="mod-usage__name">
                          <i style={{ backgroundColor: color }} aria-hidden="true" />
                          {mod.name}
                        </span>
                        <span className="mod-usage__stats">
                          {mod.count} of {plays.length} ({formatPercent(mod.share, 0)})
                        </span>
                      </div>
                      <span className="mod-usage__track" aria-hidden="true">
                        <span
                          className="mod-usage__fill"
                          style={{ width: `${Math.max(2, mod.share * 100)}%`, backgroundColor: color }}
                        />
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="panel plays-card">
            <div className="panel-head">
              <div>
                <h3>Top plays</h3>
                <p className="panel-sub">
                  {sort === 'date' ? 'Newest first' : `${sortLabel(sort)}, highest first`}. On
                  phones the list switches to cards.
                </p>
              </div>
              <span className="panel-note">
                Showing {visibleRows.length} of {rows.length}
              </span>
            </div>

            <div className="plays-controls">
              <div className="plays-control">
                <span className="plays-control__label" id="plays-sort-label">
                  Sort by
                </span>
                <div className="filter-row" role="group" aria-labelledby="plays-sort-label">
                  {SORT_OPTIONS.map((option) => (
                    <button
                      key={option.key}
                      type="button"
                      className={`filter-chip${sort === option.key ? ' is-active' : ''}`}
                      aria-pressed={sort === option.key}
                      onClick={() => setSort(option.key)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="plays-control">
                <span className="plays-control__label" id="plays-family-label">
                  Mods
                </span>
                <div className="filter-row" role="group" aria-labelledby="plays-family-label">
                  {FAMILY_OPTIONS.map((option) => (
                    <button
                      key={option.key}
                      type="button"
                      className={`filter-chip${family === option.key ? ' is-active' : ''}`}
                      aria-pressed={family === option.key}
                      onClick={() => setFamily(option.key)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              {filtersOn ? (
                <button className="btn btn--ghost plays-reset" type="button" onClick={resetFilters}>
                  Clear filters
                </button>
              ) : null}
            </div>

            {rows.length === 0 ? (
              <div className="chart-empty">
                <p>No plays match this filter.</p>
                <span>Loosen the mod filter or switch the sort to see the list again.</span>
              </div>
            ) : (
              <div id="plays-list">
                <div className="plays-table-wrap">
                  <table className="plays-table">
                    <caption className="sr-only">{listLabel(sort, family)}</caption>
                    <thead>
                      <tr>
                        <th scope="col" className="cell-rank">
                          #
                        </th>
                        <th scope="col">Beatmap</th>
                        <th scope="col">Mods</th>
                        <th scope="col" className="cell-num">
                          Accuracy
                        </th>
                        <th scope="col" className="cell-num">
                          Combo
                        </th>
                        <th scope="col" className="cell-num">
                          PP
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleRows.map((row) => (
                        <tr key={row.play.ScoreId}>
                          <td className="cell-rank">
                            <span className="rank-index">{row.index + 1}</span>
                          </td>
                          <td className="cell-map">
                            <p className="play-artist">{row.artist}</p>
                            <p className="play-title">{row.title}</p>
                            <p className="play-sub">
                              <span className="play-diff">{row.difficulty}</span>
                              <span className="play-mapper">by {row.mapper}</span>
                              <time dateTime={row.play.PlayedDate}>{formatDate(row.play.PlayedDate)}</time>
                            </p>
                          </td>
                          <td>
                            <ModChips chips={row.mods.chips} />
                          </td>
                          <td className="cell-num">
                            <span className="play-acc">
                              {formatPercent(row.accuracy)}
                              <GradeBadge grade={row.grade} color={row.gradeColor} />
                            </span>
                          </td>
                          <td className="cell-num">
                            {formatNumber(row.play.MapCombo)}
                            <span className="unit">x</span>
                          </td>
                          <td className="cell-num cell-pp">
                            {formatDecimal(row.pp)}
                            <span className="unit">pp</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <ol className="play-cards" aria-label={listLabel(sort, family)}>
                  {visibleRows.map((row) => (
                    <li key={row.play.ScoreId} className="play-card">
                      <div className="play-card__head">
                        <span className="rank-index">#{row.index + 1}</span>
                        <div className="play-card__titles">
                          <p className="play-artist">{row.artist}</p>
                          <p className="play-title">{row.title}</p>
                        </div>
                      </div>

                      <p className="play-sub">
                        <span className="play-diff">{row.difficulty}</span>
                        <span className="play-mapper">by {row.mapper}</span>
                      </p>

                      <div className="play-card__mods">
                        <ModChips chips={row.mods.chips} />
                      </div>

                      <dl className="play-card__metrics">
                        <div>
                          <dt>Accuracy</dt>
                          <dd>
                            {formatPercent(row.accuracy)}
                            <GradeBadge grade={row.grade} color={row.gradeColor} />
                          </dd>
                        </div>
                        <div>
                          <dt>Combo</dt>
                          <dd>
                            {formatNumber(row.play.MapCombo)}
                            <span className="unit">x</span>
                          </dd>
                        </div>
                        <div>
                          <dt>PP</dt>
                          <dd className="cell-pp">
                            {formatDecimal(row.pp)}
                            <span className="unit">pp</span>
                          </dd>
                        </div>
                      </dl>

                      <time className="play-card__date" dateTime={row.play.PlayedDate}>
                        {formatDate(row.play.PlayedDate)}
                      </time>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {hiddenCount > 0 ? (
              <div className="plays-more">
                <button
                  className="btn btn--secondary"
                  type="button"
                  aria-expanded={expanded}
                  aria-controls="plays-list"
                  onClick={() => setExpanded((value) => !value)}
                >
                  {expanded ? 'Show top 10' : `Show all ${rows.length}`}
                  <ChevronDownIcon size={18} className={expanded ? 'is-flipped' : undefined} />
                </button>
              </div>
            ) : null}
          </div>
        </>
      )}
    </section>
  );
}
