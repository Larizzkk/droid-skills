import type { PlayRow } from '../lib/playFilters';
import { getChipFamily } from '../lib/mods';
import { formatDate, formatDecimal, formatNumber, formatPercent } from '../lib/format';
import { ChevronDownIcon } from './Icons';

interface PlayListProps {
  rows: PlayRow[];
  visibleRows: PlayRow[];
  label: string;
  expanded: boolean;
  hiddenCount: number;
  onToggleExpand: () => void;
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

export function PlayList({
  rows,
  visibleRows,
  label,
  expanded,
  hiddenCount,
  onToggleExpand,
}: PlayListProps) {
  if (rows.length === 0) {
    return (
      <div className="chart-empty">
        <p>No plays match this filter.</p>
        <span>Loosen the mod filter or switch the sort to see the list again.</span>
      </div>
    );
  }

  return (
    <>
      <div id="plays-list">
        <div className="plays-table-wrap">
          <table className="plays-table">
            <caption className="sr-only">{label}</caption>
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

        <ol className="play-cards" aria-label={label}>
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

      {hiddenCount > 0 ? (
        <div className="plays-more">
          <button
            className="btn btn--secondary"
            type="button"
            aria-expanded={expanded}
            aria-controls="plays-list"
            onClick={onToggleExpand}
          >
            {expanded ? 'Show top 10' : `Show all ${rows.length}`}
            <ChevronDownIcon size={18} className={expanded ? 'is-flipped' : undefined} />
          </button>
        </div>
      ) : null}
    </>
  );
}
