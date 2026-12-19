import {
  FAMILY_OPTIONS,
  SORT_OPTIONS,
  type FamilyFilter,
  type SortKey,
} from '../lib/playFilters';

interface PlaysControlsProps {
  sort: SortKey;
  family: FamilyFilter;
  filtersOn: boolean;
  onSortChange: (sort: SortKey) => void;
  onFamilyChange: (family: FamilyFilter) => void;
  onReset: () => void;
}

export function PlaysControls({
  sort,
  family,
  filtersOn,
  onSortChange,
  onFamilyChange,
  onReset,
}: PlaysControlsProps) {
  return (
    <div className="plays-controls">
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
