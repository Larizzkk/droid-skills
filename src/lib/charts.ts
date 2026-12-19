import type { DroidScore } from '../types/osudroid';
import { getModSummary, normalizeMods, type ModFamily } from './mods';
import { clamp, normalizeAccuracy } from './skills';

export interface AccuracyPoint {
  index: number;
  accuracy: number;
  pp: number;
  label: string;
  date: Date | null;
  rank: string;
  title: string;
}

export interface GradeSegment {
  grade: string;
  count: number;
  share: number;
  color: string;
}

export interface ModUsage {
  name: string;
  count: number;
  share: number;
  pp: number;
}

export interface MapTitle {
  artist: string;
  title: string;
  difficulty: string;
  mapper: string;
}

export interface ModUsageSummary {
  totalPlays: number;
}

const GRADE_ORDER = ['XH', 'X', 'SH', 'S', 'A', 'B', 'C', 'D'];
const GRADE_COLORS: Record<string, string> = {
  XH: '#7aa2ff',
  X: '#7aa2ff',
  SH: '#5eead4',
  S: '#5eead4',
  A: '#f472b6',
  B: '#fbbf24',
  C: '#c4b5fd',
  D: '#fb923c',
};

export const OTHER_GRADE_COLOR = '#8b8490';

/**
 * One tint per mod family, tuned to stay readable on the dark cards. Shared so
 * the top-50 list and the activity panel never disagree about a family's colour.
 */
export const FAMILY_COLORS: Record<ModFamily, string> = {
  speed: '#f9a8d4',
  reading: '#7aa2ff',
  difficulty: '#fbbf24',
  easy: '#5eead4',
  other: '#d9f99d',
  none: '#8b8490',
};

export function normalizeGrade(grade: string | null | undefined): string {
  const value = (grade ?? '').trim().toUpperCase();
  if (!value) return 'D';
  if (value === 'SS') return 'X';
  if (value === 'SSH' || value === 'SS+' || value === 'XH') return 'XH';
  return value;
}

export function gradeColor(grade: string): string {
  return GRADE_COLORS[normalizeGrade(grade)] ?? OTHER_GRADE_COLOR;
}

export function parseMapTitle(filename: string): MapTitle {
  const raw = (filename ?? '').trim();

  const full = raw.match(/^(.*?)\s+-\s+(.*?)\s+\(([^()]*)\)\s+\[([^[\]]*)\]$/);

  if (full) {
    const [, artist = '', title = '', mapper = '', difficulty = ''] = full;
    return {
      artist: artist.trim() || 'Unknown artist',
      title: title.trim() || 'Untitled',
      mapper: mapper.trim() || 'unknown mapper',
      difficulty: difficulty.trim() || 'Unrated',
    };
  }

  const loose = raw.match(/^(.*?)\s+-\s+(.*)$/);

  if (loose) {
    const [, artist = '', title = ''] = loose;
    return {
      artist: artist.trim() || 'Unknown artist',
      title: title.trim() || raw,
      mapper: 'unknown mapper',
      difficulty: 'Unrated',
    };
  }

  return {
    artist: raw ? 'Beatmap' : 'Unknown artist',
    title: raw || 'Untitled',
    mapper: 'unknown mapper',
    difficulty: 'Unrated',
  };
}

/**
 * Picks the 0..1 window the accuracy axis runs across. A tight spread of
 * values would otherwise draw a flat line, so the window always covers at
 * least four percentage points and keeps a little padding around the data.
 */
export function niceDomain(values: number[]): { min: number; max: number } {
  if (values.length === 0) return { min: 0.8, max: 1 };
  const low = Math.min(...values);
  const high = Math.max(...values);
  const pad = Math.max(0.0125, (high - low) * 0.2);
  let min = Math.max(0, Math.floor((low - pad) * 100) / 100);
  let max = Math.min(1, Math.ceil((high + pad) * 100) / 100);

  if (max - min < 0.04) {
    const middle = (max + min) / 2;
    min = Math.max(0, middle - 0.02);
    max = Math.min(1, middle + 0.02);
    if (max - min < 0.04) {
      if (min === 0) max = 0.04;
      else min = Math.max(0, max - 0.04);
    }
  }

  return { min, max };
}

export function getAccuracyTrend(scores: DroidScore[], limit = 50): AccuracyPoint[] {
  const chronological = [...(scores ?? [])]
    .filter((score) => Number.isFinite(score?.MapAccuracy) && score.MapAccuracy > 0)
    .sort((a, b) => {
      const aTime = Date.parse(a.PlayedDate ?? '');
      const bTime = Date.parse(b.PlayedDate ?? '');
      return (Number.isFinite(aTime) ? aTime : 0) - (Number.isFinite(bTime) ? bTime : 0);
    })
    .slice(-limit);

  return chronological.map((score, index) => {
    const date = new Date(score.PlayedDate);
    const title = parseMapTitle(score.Filename);

    return {
      index,
      accuracy: normalizeAccuracy(score.MapAccuracy),
      pp: Number.isFinite(score.MapPP) ? score.MapPP : 0,
      label: `${title.artist}: ${title.title}`,
      date: Number.isNaN(date.getTime()) ? null : date,
      rank: normalizeGrade(score.MapRank),
      title: score.Filename,
    };
  });
}

export function getGradeBreakdown(scores: DroidScore[]): GradeSegment[] {
  const counts = new Map<string, number>();

  for (const score of scores ?? []) {
    const grade = normalizeGrade(score?.MapRank);
    counts.set(grade, (counts.get(grade) ?? 0) + 1);
  }

  const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
  if (total === 0) return [];

  const known = GRADE_ORDER.filter((grade) => counts.has(grade)).map((grade) => ({
    grade,
    count: counts.get(grade) ?? 0,
    share: (counts.get(grade) ?? 0) / total,
    color: gradeColor(grade),
  }));

  const knownSet = new Set(GRADE_ORDER);
  const otherCount = [...counts.entries()]
    .filter(([grade]) => !knownSet.has(grade))
    .reduce((sum, [, count]) => sum + count, 0);

  if (otherCount > 0) {
    known.push({
      grade: 'Other',
      count: otherCount,
      share: otherCount / total,
      color: OTHER_GRADE_COLOR,
    });
  }

  return known;
}

export function getModUsage(scores: DroidScore[]): ModUsage[] {
  const usage = new Map<string, { count: number; pp: number }>();
  const total = scores?.length ?? 0;

  if (total === 0) return [];

  for (const score of scores ?? []) {
    const summary = getModSummary(score);
    const names = new Set<string>();

    for (const acronym of summary.acronyms) {
      if (acronym === 'NC' || acronym === 'DT') names.add('DT/NC');
      else if (acronym === 'CS') names.add('CS');
      else if (acronym === 'DC' || acronym === 'HT') names.add('HT/DC');
      else names.add(acronym);
    }

    for (const name of names) {
      const current = usage.get(name) ?? { count: 0, pp: 0 };
      current.count += 1;
      current.pp += Number.isFinite(score.MapPP) ? score.MapPP : 0;
      usage.set(name, current);
    }
  }

  return [...usage.entries()]
    .map(([name, value]) => ({
      name,
      count: value.count,
      share: value.count / total,
      pp: value.pp,
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export function getPpConcentration(scores: DroidScore[], topCount = 5): number {
  const totalPp = (scores ?? []).reduce(
    (sum, score) => sum + (Number.isFinite(score.MapPP) ? Math.max(0, score.MapPP) : 0),
    0,
  );

  if (totalPp <= 0) return 0;

  const sorted = [...scores].sort((a, b) => b.MapPP - a.MapPP).slice(0, topCount);
  const topPp = sorted.reduce((sum, score) => sum + Math.max(0, score.MapPP), 0);
  return clamp(topPp / totalPp, 0, 1);
}

export function getModChips(score: DroidScore): string[] {
  return getModSummary(score).chips;
}

export { normalizeMods };
