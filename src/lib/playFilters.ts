import type { DroidProfile, DroidScore } from '../types/osudroid';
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

/** Which pool the list reads from: the ranked top 50 or every score on record. */
export type ScoreSource = 'top' | 'all';

export const DEFAULT_VISIBLE = 10;

export const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'pp', label: 'PP' },
  { key: 'accuracy', label: 'Accuracy' },
  { key: 'combo', label: 'Combo' },
  { key: 'date', label: 'Date' },
];

export const SCORE_OPTIONS: { key: ScoreSource; label: string }[] = [
  { key: 'top', label: 'Top 50' },
  { key: 'all', label: 'All scores' },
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

/**
 * Picks the score pool for the list. The API hands out two windows that
 * overlap: the ranked top 50 and the last 50 played. "All scores" is their
 * union, deduped by score id, so a play that sits in both shows up once.
 */
export function collectPlays(
  profile: Pick<DroidProfile, 'Top50Plays' | 'Last50Scores'>,
  source: ScoreSource,
): DroidScore[] {
  const top = profile.Top50Plays ?? [];
  if (source === 'top') return [...top];

  const seen = new Set<number>();
  const merged: DroidScore[] = [];
  for (const score of [...top, ...(profile.Last50Scores ?? [])]) {
    if (seen.has(score.ScoreId)) continue;
    seen.add(score.ScoreId);
    merged.push(score);
  }
  return merged;
}

function familySuffix(family: FamilyFilter): string {
  if (family === 'all') return '';
  // "No mods" already ends in "mods", so it would read "no mods mods".
  if (family === 'none') return ' with no mods';
  const label = FAMILY_OPTIONS.find((option) => option.key === family)?.label.toLowerCase();
  return ` with ${label} mods`;
}

/** The list label stays "Top 50 plays by PP" while the view is untouched. */
export function listLabel(
  sort: SortKey,
  family: FamilyFilter,
  source: ScoreSource = 'top',
): string {
  const headline = source === 'all' ? 'All scores' : 'Top 50 plays';
  if (family === 'all' && sort === 'pp') return `${headline} by PP`;
  return `${headline}, ${sortLabel(sort).toLowerCase()}${familySuffix(family)}`;
}
