import type { DroidProfile, DroidScore } from '../types/osudroid';
import { getModFamily, getModSummary, type ModFamily } from './mods';

/**
 * Judgement counters as the API returns them: geki is the rainbow 300, perfect
 * the plain 300, then katu/good/bad step down and miss is the drop.
 */
export type JudgementKey = 'geki' | 'perfect' | 'katu' | 'good' | 'bad' | 'miss';

export const JUDGEMENT_KEYS: readonly JudgementKey[] = [
  'geki',
  'perfect',
  'katu',
  'good',
  'bad',
  'miss',
];

export interface JudgementProfile {
  /** How many scores carried judgement counters at all. */
  scores: number;
  counts: Record<JudgementKey, number>;
  /** Share of every counted judgement, 0..1 per judgement. */
  shares: Record<JudgementKey, number>;
  /** Rainbow plus plain 300s over everything: the clean-hit ratio. */
  hitRatio: number;
  /** Misses over everything. */
  missRatio: number;
  /** 50s over everything: the "sneaked a bad hit in" ratio. */
  badRatio: number;
  /** Share of scores that finished without a single miss. */
  comboRatio: number;
  /** Average combo across those scores, 0 when nothing was counted. */
  averageCombo: number;
}

export interface PpDecayPoint {
  /** 1-based position after sorting by PP, highest first. */
  rank: number;
  pp: number;
  /** This play's slice of the whole top-50 PP pool, 0..1. */
  share: number;
  /** Running share up to and including this rank, 0..1. */
  cumulative: number;
}

export interface PpDecay {
  /** Sum of PP across every top play with a usable value. */
  total: number;
  average: number;
  median: number;
  points: PpDecayPoint[];
  top1: number;
  top5: number;
  top10: number;
  top25: number;
}

export type Freshness = 'fresh' | 'recent' | 'stale' | 'dormant' | 'unknown';

export interface RateShare {
  rate: number;
  count: number;
  share: number;
}

export interface FamilyShare {
  family: ModFamily;
  count: number;
  share: number;
}

export interface ActivityProfile {
  /** Length of the recent-score window. */
  recent: number;
  /** Length of the best-plays list. */
  top: number;
  /** Recent scores that also made the top 50: how often a fresh play sticks. */
  overlap: number;
  overlapShare: number;
  lastPlayedAt: Date | null;
  daysSinceLastPlay: number | null;
  freshness: Freshness;
  /** Days covered by the recent window, null when it spans less than a day. */
  windowDays: number | null;
  /** Recent scores per week across that window, null when there is no span. */
  perWeek: number | null;
  rates: RateShare[];
  families: FamilyShare[];
}

const MS_PER_DAY = 86_400_000;

function safeCount(value: number | null | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

function safePp(value: number | null | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

function parseTime(value: string | null | undefined): number | null {
  if (!value) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : null;
}

function emptyCounts(): Record<JudgementKey, number> {
  return { geki: 0, perfect: 0, katu: 0, good: 0, bad: 0, miss: 0 };
}

/**
 * Sums the judgement counters of a score list. Scores that report nothing are
 * skipped instead of counted as zeroes, otherwise a profile with partial data
 * would look like a run of perfect plays.
 */
export function getJudgementProfile(scores: DroidScore[]): JudgementProfile {
  const counts = emptyCounts();
  let used = 0;
  let comboTotal = 0;
  let scored = 0;
  let cleanRuns = 0;

  for (const score of scores ?? []) {
    const values: Record<JudgementKey, number | null> = {
      geki: score?.MapGeki,
      perfect: score?.MapPerfect,
      katu: score?.MapKatu,
      good: score?.MapGood,
      bad: score?.MapBad,
      miss: score?.MapMiss,
    };

    const hasData = JUDGEMENT_KEYS.some((key) => safeCount(values[key]) > 0);
    if (!hasData) continue;

    used += 1;
    for (const key of JUDGEMENT_KEYS) counts[key] += safeCount(values[key]);
    if (values.miss === 0) cleanRuns += 1;

    if (typeof score?.MapCombo === 'number' && Number.isFinite(score.MapCombo)) {
      comboTotal += score.MapCombo;
      scored += 1;
    }
  }

  const total = JUDGEMENT_KEYS.reduce((sum, key) => sum + counts[key], 0);
  const shares = emptyCounts();
  for (const key of JUDGEMENT_KEYS) shares[key] = total > 0 ? counts[key] / total : 0;

  const clean = counts.geki + counts.perfect;

  return {
    scores: used,
    counts,
    shares,
    hitRatio: total > 0 ? clean / total : 0,
    missRatio: total > 0 ? counts.miss / total : 0,
    badRatio: total > 0 ? counts.bad / total : 0,
    comboRatio: used > 0 ? cleanRuns / used : 0,
    averageCombo: scored > 0 ? comboTotal / scored : 0,
  };
}

/**
 * Walks the top plays from best to worst and records how much of the pool each
 * rank still holds. A steep drop means a handful of scores carry the profile.
 */
export function getPpDecay(scores: DroidScore[]): PpDecay {
  const values = (scores ?? [])
    .map((score) => safePp(score?.MapPP))
    .filter((pp) => pp > 0)
    .sort((first, second) => second - first);

  const total = values.reduce((sum, pp) => sum + pp, 0);
  if (values.length === 0 || total <= 0) {
    return { total: 0, average: 0, median: 0, points: [], top1: 0, top5: 0, top10: 0, top25: 0 };
  }

  let running = 0;
  const points: PpDecayPoint[] = values.map((pp, index) => {
    running += pp;
    return {
      rank: index + 1,
      pp,
      share: pp / total,
      cumulative: running / total,
    };
  });

  const shareUpTo = (rank: number) =>
    points.slice(0, rank).reduce((sum, point) => sum + point.share, 0);

  const middle = Math.floor(values.length / 2);
  const median =
    values.length % 2 === 0
      ? ((values[middle - 1] ?? 0) + (values[middle] ?? 0)) / 2
      : (values[middle] ?? 0);

  return {
    total,
    average: total / values.length,
    median,
    points,
    top1: shareUpTo(1),
    top5: shareUpTo(5),
    top10: shareUpTo(10),
    top25: shareUpTo(25),
  };
}

/**
 * A score is filed under the family that changes the play the most: a DT+HD run
 * is a speed play, not a reading one. One score counts once so the shares stay
 * comparable with each other.
 */
function scoreFamily(score: DroidScore): ModFamily {
  const mods = score?.Mods ?? [];
  if (!Array.isArray(mods) || mods.length === 0) return 'none';

  const families = new Set(mods.map((mod) => getModFamily(mod)));
  const priority: ModFamily[] = ['speed', 'difficulty', 'reading', 'easy', 'other'];
  return priority.find((family) => families.has(family)) ?? 'none';
}

/**
 * Reads recency and pace from the recent-score window, and how that window
 * compares with the best-plays list it feeds. `now` is injected so tests can
 * pin the clock instead of depending on the day the suite runs.
 */
export function getActivityProfile(profile: DroidProfile, now: Date = new Date()): ActivityProfile {
  const recent = profile?.Last50Scores ?? [];
  const top = profile?.Top50Plays ?? [];

  const topIds = new Set(
    top.map((score) => score?.ScoreId).filter((id) => typeof id === 'number'),
  );
  const overlap = recent.filter((score) => topIds.has(score?.ScoreId)).length;

  const times = recent
    .map((score) => parseTime(score?.PlayedDate))
    .filter((time): time is number => time !== null)
    .sort((first, second) => first - second);

  const lastTime = times.length > 0 ? (times[times.length - 1] ?? null) : null;
  const firstTime = times.length > 0 ? (times[0] ?? null) : null;
  const nowTime = Number.isFinite(now.getTime()) ? now.getTime() : null;

  let daysSinceLastPlay: number | null = null;
  if (lastTime !== null && nowTime !== null) {
    daysSinceLastPlay = Math.max(0, (nowTime - lastTime) / MS_PER_DAY);
  }

  let freshness: Freshness = 'unknown';
  if (daysSinceLastPlay !== null) {
    if (daysSinceLastPlay < 2) freshness = 'fresh';
    else if (daysSinceLastPlay < 10) freshness = 'recent';
    else if (daysSinceLastPlay < 45) freshness = 'stale';
    else freshness = 'dormant';
  }

  let windowDays: number | null = null;
  let perWeek: number | null = null;
  if (firstTime !== null && lastTime !== null) {
    const span = (lastTime - firstTime) / MS_PER_DAY;
    if (span >= 1) {
      windowDays = span;
      perWeek = (recent.length / span) * 7;
    }
  }

  const rateCounts = new Map<number, number>();
  const familyCounts = new Map<ModFamily, number>();
  for (const score of recent) {
    const rate = Number(getModSummary(score).rate.toFixed(2));
    rateCounts.set(rate, (rateCounts.get(rate) ?? 0) + 1);

    const family = scoreFamily(score);
    familyCounts.set(family, (familyCounts.get(family) ?? 0) + 1);
  }

  const rates: RateShare[] = [...rateCounts.entries()]
    .map(([rate, count]) => ({ rate, count, share: recent.length > 0 ? count / recent.length : 0 }))
    .sort((first, second) => second.count - first.count || second.rate - first.rate);

  const families: FamilyShare[] = [...familyCounts.entries()]
    .map(([family, count]) => ({
      family,
      count,
      share: recent.length > 0 ? count / recent.length : 0,
    }))
    .sort((first, second) => second.count - first.count || first.family.localeCompare(second.family));

  return {
    recent: recent.length,
    top: top.length,
    overlap,
    overlapShare: recent.length > 0 ? overlap / recent.length : 0,
    lastPlayedAt: lastTime !== null ? new Date(lastTime) : null,
    daysSinceLastPlay,
    freshness,
    windowDays,
    perWeek,
    rates,
    families,
  };
}

export function freshnessLabel(freshness: Freshness): string {
  switch (freshness) {
    case 'fresh':
      return 'Playing right now';
    case 'recent':
      return 'Active this week';
    case 'stale':
      return 'Quiet for a while';
    case 'dormant':
      return 'Long break';
    default:
      return 'No recent scores';
  }
}
