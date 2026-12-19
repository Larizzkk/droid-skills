import type { DroidScore } from '../types/osudroid';
import { gradeColor, normalizeGrade, parseMapTitle } from './charts';
import { getModFamily, getModSummary, normalizeMods, type ModFamily, type ModSummary } from './mods';
import { normalizeAccuracy } from './skills';

export interface PlayRow {
  play: DroidScore;
  index: number;
  artist: string;
  title: string;
  mapper: string;
  difficulty: string;
  mods: ModSummary;
  accuracy: number;
  pp: number;
  grade: string;
  gradeColor: string;
}

export type SortKey = 'pp' | 'accuracy' | 'combo' | 'date';

export type FamilyFilter = ModFamily | 'all';

export const DEFAULT_VISIBLE = 10;

export const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'pp', label: 'PP' },
  { key: 'accuracy', label: 'Accuracy' },
  { key: 'combo', label: 'Combo' },
  { key: 'date', label: 'Date' },
];

export const FAMILY_OPTIONS: { key: FamilyFilter; label: string }[] = [
  { key: 'all', label: 'All mods' },
  { key: 'speed', label: 'Speed' },
  { key: 'reading', label: 'Reading' },
  { key: 'difficulty', label: 'Difficulty' },
  { key: 'easy', label: 'Easy' },
  { key: 'other', label: 'Other' },
  { key: 'none', label: 'No mods' },
];

export function sortLabel(key: SortKey): string {
  return SORT_OPTIONS.find((option) => option.key === key)?.label ?? 'PP';
}

function toRow(play: DroidScore): PlayRow {
  const parsed = parseMapTitle(play.Filename);
  const grade = normalizeGrade(play.MapRank);

  return {
    play,
    index: 0,
    artist: parsed.artist,
    title: parsed.title,
    mapper: parsed.mapper,
    difficulty: parsed.difficulty,
    mods: getModSummary(play),
    accuracy: normalizeAccuracy(play.MapAccuracy),
    pp: Number.isFinite(play.MapPP) ? play.MapPP : 0,
    grade,
    gradeColor: gradeColor(grade),
  };
}

function rowTime(row: PlayRow): number {
  const time = Date.parse(row.play.PlayedDate ?? '');
  return Number.isFinite(time) ? time : 0;
}

function compareRows(first: PlayRow, second: PlayRow, sort: SortKey): number {
  switch (sort) {
    case 'accuracy':
      return second.accuracy - first.accuracy;
    case 'combo':
      return (second.play.MapCombo ?? 0) - (first.play.MapCombo ?? 0);
    case 'date':
      return rowTime(second) - rowTime(first);
    default:
      return second.pp - first.pp;
  }
}

function matchesFamily(row: PlayRow, family: FamilyFilter): boolean {
  if (family === 'all') return true;
  const mods = normalizeMods(row.play.Mods);
  if (family === 'none') return mods.length === 0;
  return mods.some((mod) => getModFamily(mod) === family);
}

/**
 * Filters the top plays, sorts them the way the controls ask for, and numbers
 * them by their place in that view. Renumbering happens last so the rank on
 * screen always matches the order on screen.
 */
export function buildRows(plays: DroidScore[], sort: SortKey, family: FamilyFilter): PlayRow[] {
  return plays
    .map((play) => toRow(play))
    .filter((row) => matchesFamily(row, family))
    .sort((first, second) => compareRows(first, second, sort))
    .map((row, index) => ({ ...row, index }));
}

function familySuffix(family: FamilyFilter): string {
  if (family === 'all') return '';
  // "No mods" already ends in "mods", so it would read "no mods mods".
  if (family === 'none') return ' with no mods';
  const label = FAMILY_OPTIONS.find((option) => option.key === family)?.label.toLowerCase();
  return ` with ${label} mods`;
}

/** The list label stays "Top 50 plays by PP" while the view is untouched. */
export function listLabel(sort: SortKey, family: FamilyFilter): string {
  if (family === 'all' && sort === 'pp') return 'Top 50 plays by PP';
  return `Top 50 plays, ${sortLabel(sort).toLowerCase()}${familySuffix(family)}`;
}
