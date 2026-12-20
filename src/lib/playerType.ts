import type { DroidProfile } from '../types/osudroid';
import type { SkillAnalysis } from './skills';
import { normalizeAccuracy } from './skills';
import { normalizeGrade } from './charts';
import { getModFamily, getModSummary, normalizeMods, type ModFamily } from './mods';
import { getActivityProfile, getPpDecay, type Freshness } from './insights';
import { CANDIDATES } from './playerStyles';

export { PLAY_STYLE_CATALOGUE } from './playerStyles';

/**
 * A named read on the player: one short label, one sentence, and the numbers
 * that earned it. The report picks a single style per profile so the answer
 * stays specific instead of turning into a list of everything.
 */
export interface PlayStyle {
  key: string;
  name: string;
  tagline: string;
}

export interface PlayStyleRead {
  style: PlayStyle;
  /** Two or three facts that point at the style, ready to render. */
  evidence: string[];
}

/** Every number the classifier looks at, flattened so matchers stay one-liners. */
export interface StyleSignals {
  playcount: number;
  overallPp: number;
  accuracy: number;
  globalRank: number | null;
  countryRank: number | null;
  ratedPlayCount: number;
  strongestLabel: string;
  strongestValue: number;
  weakestLabel: string;
  weakestValue: number;
  spread: number;
  index: number;
  freshness: Freshness;
  perWeek: number | null;
  recent: number;
  overlap: number;
  overlapShare: number;
  speedShare: number;
  hiddenShare: number;
  hardRockShare: number;
  easyShare: number;
  flashlightShare: number;
  noneShare: number;
  overclockShare: number;
  maxRate: number;
  noMissShare: number;
  avgAccuracy: number;
  accStdDev: number;
  ssShare: number;
  familyCount: number;
  top1Share: number;
  top10Share: number;
}

export interface StyleCandidate {
  style: PlayStyle;
  /** Returns 0 when the profile does not qualify, otherwise how strongly. */
  match: (signals: StyleSignals) => number;
  evidence: (signals: StyleSignals) => string[];
}

function collectSignals(
  profile: DroidProfile,
  analysis: SkillAnalysis,
  now: Date,
): StyleSignals {
  const top = profile.Top50Plays ?? [];
  const total = top.length;
  const share = (count: number) => (total > 0 ? count / total : 0);

  let speed = 0;
  let hidden = 0;
  let hardRock = 0;
  let easy = 0;
  let flashlight = 0;
  let none = 0;
  let overclock = 0;
  let noMiss = 0;
  let ss = 0;
  const accuracies: number[] = [];
  let maxRate = 1;
  const families = new Set<ModFamily>();

  for (const score of top) {
    const summary = getModSummary(score);
    if (summary.hasSpeed) speed += 1;
    if (summary.hasHidden) hidden += 1;
    if (summary.hasHardRock) hardRock += 1;
    if (summary.hasEasy) easy += 1;
    if (summary.hasFlashlight) flashlight += 1;
    if (summary.rate >= 1.7) overclock += 1;
    maxRate = Math.max(maxRate, summary.rate);

    const mods = normalizeMods(score.Mods);
    if (mods.length === 0) {
      none += 1;
      families.add('none');
    } else {
      for (const mod of mods) families.add(getModFamily(mod));
    }

    const accuracy = score.MapAccuracy;
    if (typeof accuracy === 'number' && Number.isFinite(accuracy) && accuracy > 0) {
      accuracies.push(normalizeAccuracy(accuracy));
    }
    if (Math.max(0, score.MapMiss ?? 0) === 0) noMiss += 1;

    const grade = normalizeGrade(score.MapRank);
    if (grade === 'X' || grade === 'XH') ss += 1;
  }

  const decay = getPpDecay(top);
  const activity = getActivityProfile(profile, now);
  const avgAccuracy =
    accuracies.length > 0 ? accuracies.reduce((sum, value) => sum + value, 0) / accuracies.length : 0;
  const accStdDev =
    accuracies.length > 0
      ? Math.sqrt(
          accuracies.reduce((sum, value) => sum + (value - avgAccuracy) ** 2, 0) /
            accuracies.length,
        )
      : 0;

  return {
    playcount: profile.OverallPlaycount ?? 0,
    overallPp: profile.OverallPP ?? 0,
    accuracy: profile.OverallAccuracy ?? 0,
    globalRank: profile.GlobalRank ?? null,
    countryRank: profile.CountryRank ?? null,
    ratedPlayCount: analysis.ratedPlayCount,
    strongestLabel: analysis.strongest.label,
    strongestValue: analysis.strongest.value,
    weakestLabel: analysis.weakest.label,
    weakestValue: analysis.weakest.value,
    spread: analysis.spread,
    index: analysis.index,
    freshness: activity.freshness,
    perWeek: activity.perWeek,
    recent: activity.recent,
    overlap: activity.overlap,
    overlapShare: activity.recent > 0 ? activity.overlap / activity.recent : 0,
    speedShare: share(speed),
    hiddenShare: share(hidden),
    hardRockShare: share(hardRock),
    easyShare: share(easy),
    flashlightShare: share(flashlight),
    noneShare: share(none),
    overclockShare: share(overclock),
    maxRate,
    noMissShare: share(noMiss),
    avgAccuracy,
    accStdDev,
    ssShare: share(ss),
    familyCount: families.size,
    top1Share: decay.top1,
    top10Share: decay.top10,
  };
}

/**
 * Picks the one style that fits the profile best. Candidates run strongest
 * match first and ties go to the earlier entry, so rare habits beat the
 * generic ones and every profile lands on exactly one name.
 */
export function getPlayStyle(
  profile: DroidProfile,
  analysis: SkillAnalysis,
  now: Date = new Date(),
): PlayStyleRead {
  const signals = collectSignals(profile, analysis, now);

  let best: StyleCandidate = CANDIDATES[CANDIDATES.length - 1]!;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (const candidate of CANDIDATES) {
    const score = candidate.match(signals);
    if (score > bestScore) {
      best = candidate;
      bestScore = score;
    }
  }

  return { style: best.style, evidence: best.evidence(signals) };
}
