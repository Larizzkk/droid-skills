import { useState } from 'react';
import type { DroidProfile } from '../types/osudroid';
import { FAMILY_COLORS, getModUsage } from '../lib/charts';
import { getChipFamily } from '../lib/mods';
import {
  DEFAULT_VISIBLE,
  buildRows,
  collectPlays,
  listLabel,
  sortLabel,
  type FamilyFilter,
  type ScoreSource,
  type SortKey,
} from '../lib/playFilters';
import { formatPercent } from '../lib/format';
import { InfoIcon } from './Icons';
import { PlayList } from './PlayList';
import { PlaysControls } from './PlaysControls';

interface PlaysSectionProps {
  profile: DroidProfile;
}

export function PlaysSection({ profile }: PlaysSectionProps) {
  const [expanded, setExpanded] = useState(false);
  const [sort, setSort] = useState<SortKey>('pp');
  const [family, setFamily] = useState<FamilyFilter>('all');
  const [source, setSource] = useState<ScoreSource>('top');

  const plays = collectPlays(profile, source);
  const rows = buildRows(plays, sort, family);
  const visibleRows = expanded ? rows : rows.slice(0, DEFAULT_VISIBLE);
  const modUsage = getModUsage(plays).filter((mod) => mod.count > 0);
  const hiddenCount = Math.max(0, rows.length - DEFAULT_VISIBLE);
  const filtersOn = sort !== 'pp' || family !== 'all' || source !== 'top';
  const allScores = source === 'all';

  const resetFilters = () => {
    setSort('pp');
    setFamily('all');
    setSource('top');
    setExpanded(false);
  };

  return (
    <section id="plays" className="section reveal" aria-labelledby="plays-title">
      <div className="section-head">
        <h2 id="plays-title">{allScores ? 'Every score on the record' : 'What builds the top 50'}</h2>
        <p>
          {allScores
            ? 'The ranked top 50 together with the last 50 played, one list, with mods, accuracy, and combo exactly as the public osu!droid API returns them.'
            : 'Your best scores by PP, with mods, accuracy, and combo exactly as the public osu!droid API returns them.'}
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
                <h3>{allScores ? 'Mods across all scores' : 'Mods in the top 50'}</h3>
                <p className="panel-sub">
                  A score can count toward several mods. Tap a row to filter the list below.
                </p>
              </div>
              <span className="panel-note">
                {rows.length} {rows.length === 1 ? 'play' : 'plays'}
              </span>
            </div>

            {modUsage.length === 0 ? (
              <p className="mods-empty">
                {allScores ? 'No scores in this view used mods.' : 'No top-50 plays used mods.'}
              </p>
            ) : (
              <ul
                className="mod-usage"
                aria-label={
                  allScores ? 'Mod usage across all scores' : 'Mod usage in the top 50'
                }
              >
                {modUsage.map((mod) => {
                  const modFamily = getChipFamily(mod.name);
                  const color = FAMILY_COLORS[modFamily];
                  const isOn = family === modFamily;
                  return (
                    <li key={mod.name}>
                      {/* One tap on a row drives the filter on the list below,
                          so the bar is a control and not just a caption. */}
                      <button
                        type="button"
                        className={`mod-usage__item${isOn ? ' is-active' : ''}`}
                        aria-pressed={isOn}
                        onClick={() => setFamily(isOn ? 'all' : modFamily)}
                      >
                        <span className="mod-usage__top">
                          <span className="mod-usage__name">
                            <i style={{ backgroundColor: color }} aria-hidden="true" />
                            {mod.name}
                          </span>
                          <span className="mod-usage__stats">
                            {mod.count} of {plays.length} ({formatPercent(mod.share, 0)})
                          </span>
                        </span>
                        <span className="mod-usage__track" aria-hidden="true">
                          <span
                            className="mod-usage__fill"
                            style={{ width: `${Math.max(2, mod.share * 100)}%`, backgroundColor: color }}
                          />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="panel plays-card">
            <div className="panel-head">
              <div>
                <h3>{allScores ? 'All scores' : 'Top plays'}</h3>
                <p className="panel-sub">
                  {sort === 'date' ? 'Newest first' : `${sortLabel(sort)}, highest first`}. On
                  phones the list switches to cards.
                </p>
              </div>
              <span className="panel-note">
                Showing {visibleRows.length} of {rows.length}
              </span>
            </div>

            <PlaysControls
              sort={sort}
              family={family}
              source={source}
              filtersOn={filtersOn}
              onSortChange={setSort}
              onFamilyChange={setFamily}
              onSourceChange={setSource}
              onReset={resetFilters}
            />

            <PlayList
              rows={rows}
              visibleRows={visibleRows}
              label={listLabel(sort, family, source)}
              expanded={expanded}
              hiddenCount={hiddenCount}
              onToggleExpand={() => setExpanded((value) => !value)}
            />
          </div>
        </>
      )}
    </section>
  );
}
