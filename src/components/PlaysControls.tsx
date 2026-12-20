import {
  FAMILY_OPTIONS,
  SCORE_OPTIONS,
  SORT_OPTIONS,
  type FamilyFilter,
  type ScoreSource,
  type SortKey,
} from '../lib/playFilters';

interface PlaysControlsProps {
  sort: SortKey;
  family: FamilyFilter;
  source: ScoreSource;
  filtersOn: boolean;
  onSortChange: (sort: SortKey) => void;
  onFamilyChange: (family: FamilyFilter) => void;
  onSourceChange: (source: ScoreSource) => void;
  onReset: () => void;
}

export function PlaysControls({
  sort,
  family,
  source,
  filtersOn,
  onSortChange,
  onFamilyChange,
  onSourceChange,
  onReset,
}: PlaysControlsProps) {
  return (
    <div className="plays-controls">
      <fieldset className="plays-control" aria-labelledby="plays-source-label">
        <span className="plays-control__label" id="plays-source-label">
          Scores
        </span>
        <div className="filter-row">
          {SCORE_OPTIONS.map((option) => (
            <button
              key={option.key}
              type="button"
              className={`filter-chip${source === option.key ? ' is-active' : ''}`}
              aria-pressed={source === option.key}
              onClick={() => onSourceChange(option.key)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="plays-control" aria-labelledby="plays-sort-label">
        <span className="plays-control__label" id="plays-sort-label">
          Sort by
        </span>
        <div className="filter-row">
          {SORT_OPTIONS.map((option) => (
            <button
              key={option.key}
              type="button"
              className={`filter-chip${sort === option.key ? ' is-active' : ''}`}
              aria-pressed={sort === option.key}
              onClick={() => onSortChange(option.key)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="plays-control" aria-labelledby="plays-family-label">
        <span className="plays-control__label" id="plays-family-label">
          Mods
        </span>
        <div className="filter-row">
          {FAMILY_OPTIONS.map((option) => (
            <button
              key={option.key}
              type="button"
              className={`filter-chip${family === option.key ? ' is-active' : ''}`}
              aria-pressed={family === option.key}
              onClick={() => onFamilyChange(option.key)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </fieldset>

      {filtersOn ? (
        <button className="btn btn--ghost plays-reset" type="button" onClick={onReset}>
          Clear filters
        </button>
      ) : null}
    </div>
  );
}
