import type { DroidProfile } from '../types/osudroid';
import type { SkillAnalysis } from './skills';
import { normalizeAccuracy } from './skills';
import { normalizeGrade } from './charts';
import { getModFamily, getModSummary, normalizeMods, type ModFamily } from './mods';
import { getActivityProfile, getPpDecay, type Freshness } from './insights';
import { formatDecimal, formatNumber, formatPercent } from './format';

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
interface StyleSignals {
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

interface StyleCandidate {
  style: PlayStyle;
  /** Returns 0 when the profile does not qualify, otherwise how strongly. */
  match: (signals: StyleSignals) => number;
  evidence: (signals: StyleSignals) => string[];
}

function pct(value: number): string {
  return formatPercent(value, 0);
}

/**
 * The catalogue doubles as the priority order: rarer habits are listed first
 * so a tie always goes to the more specific reading of the profile.
 */
const CANDIDATES: StyleCandidate[] = [
  {
    style: {
      key: 'blank-slate',
      name: 'The Blank Slate',
      tagline: 'Nothing scored yet, so the axes have nothing to read.',
    },
    match: (s) => (s.ratedPlayCount === 0 ? 99 : 0),
    evidence: (s) => [
      `${formatNumber(s.playcount)} total plays`,
      'No rated top plays yet',
    ],
  },
  {
    style: {
      key: 'leaderboard-fixture',
      name: 'The Leaderboard Fixture',
      tagline: 'Top 100 globally, the kind of name other players check.',
    },
    match: (s) => (s.globalRank !== null && s.globalRank <= 100 ? 96 : 0),
    evidence: (s) => [
      `Global rank #${formatNumber(s.globalRank ?? 0)}`,
      `${formatDecimal(s.overallPp)} pp overall`,
    ],
  },
  {
    style: {
      key: 'fresh-spark',
      name: 'The Fresh Spark',
      tagline: 'A new account already putting scores on the board.',
    },
    match: (s) => (s.playcount < 250 ? 94 : 0),
    evidence: (s) => [
      `${formatNumber(s.playcount)} plays so far`,
      `${formatDecimal(s.overallPp)} pp overall`,
    ],
  },
  {
    style: {
      key: 'overclocker',
      name: 'The Overclocker',
      tagline: 'Runs custom clocks instead of grabbing the usual DT.',
    },
    match: (s) => (s.overclockShare >= 0.15 ? 88 : 0),
    evidence: (s) => [
      `${pct(s.overclockShare)} of top plays at x1.7 or faster`,
      `Peak rate x${s.maxRate.toFixed(2)}`,
    ],
  },
  {
    style: {
      key: 'flashlight-oracle',
      name: 'The Flashlight Oracle',
      tagline: 'Plays blind and still lands the notes.',
    },
    match: (s) => (s.flashlightShare >= 0.2 ? 86 : 0),
    evidence: (s) => [
      `${pct(s.flashlightShare)} of top plays with FL`,
      `${pct(s.avgAccuracy)} average accuracy`,
    ],
  },
  {
    style: {
      key: 'modless-purist',
      name: 'The Modless Purist',
      tagline: 'Raw difficulty, no mods to soften or sharpen it.',
    },
    match: (s) => (s.noneShare >= 0.55 ? 84 : 0),
    evidence: (s) => [
      `${pct(s.noneShare)} of top plays with no mods`,
      `${s.familyCount} mod ${s.familyCount === 1 ? 'family' : 'families'} tried`,
    ],
  },
  {
    style: {
      key: 'hr-merchant',
      name: 'The HR Merchant',
      tagline: 'Hard Rock on most things, chasing the bigger difficulty multiplier.',
    },
    match: (s) => (s.hardRockShare >= 0.45 ? 82 : 0),
    evidence: (s) => [
      `${pct(s.hardRockShare)} of top plays with HR`,
      `${pct(s.avgAccuracy)} average accuracy`,
    ],
  },
  {
    style: {
      key: 'hd-ghost',
      name: 'The HD Ghost',
      tagline: 'Hidden on most plays, reading the map without the approach circles.',
    },
    match: (s) => (s.hiddenShare >= 0.5 ? 80 : 0),
    evidence: (s) => [
      `${pct(s.hiddenShare)} of top plays with HD`,
      `${formatNumber(s.ratedPlayCount)} rated top plays`,
    ],
  },
  {
    style: {
      key: 'dt-devotee',
      name: 'The DT Devotee',
      tagline: 'Speed mods on most plays, comfortable above the normal clock.',
    },
    match: (s) => (s.speedShare >= 0.5 ? 78 : 0),
    evidence: (s) => [
      `${pct(s.speedShare)} of top plays with DT or NC`,
      `Peak rate x${s.maxRate.toFixed(2)}`,
    ],
  },
  {
    style: {
      key: 'ez-explorer',
      name: 'The EZ Explorer',
      tagline: 'Takes the easy route on purpose and plays the wider circles.',
    },
    match: (s) => (s.easyShare >= 0.15 ? 76 : 0),
    evidence: (s) => [
      `${pct(s.easyShare)} of top plays with EZ`,
      `${pct(s.noneShare)} with no mods at all`,
    ],
  },
  {
    style: {
      key: 'perfectionist',
      name: 'The Perfectionist',
      tagline: 'Collects SS grades the way others collect pp.',
    },
    match: (s) => (s.ssShare >= 0.15 ? 74 : 0),
    evidence: (s) => [
      `${pct(s.ssShare)} of top plays are SS grades`,
      `${pct(s.avgAccuracy)} average accuracy`,
    ],
  },
  {
    style: {
      key: 'mod-alchemist',
      name: 'The Mod Alchemist',
      tagline: 'Keeps a different setup for every map instead of one habit.',
    },
    match: (s) => (s.familyCount >= 4 ? 72 : 0),
    evidence: (s) => [
      `${s.familyCount} mod families across the top plays`,
      `${pct(s.speedShare)} of them with speed mods`,
    ],
  },
  {
    style: {
      key: 'accuracy-machine',
      name: 'The Accuracy Machine',
      tagline: 'Hits almost everything, on the profile and in the top plays.',
    },
    match: (s) => (s.accuracy >= 0.985 && s.avgAccuracy >= 0.975 ? 70 : 0),
    evidence: (s) => [
      `${formatPercent(s.accuracy)} overall accuracy`,
      `${pct(s.avgAccuracy)} across top plays`,
    ],
  },
  {
    style: {
      key: 'brawler',
      name: 'The Brawler',
      tagline: 'Trades clean accuracy for difficulty and takes the pp anyway.',
    },
    match: (s) => (s.overallPp >= 1500 && s.accuracy <= 0.945 && s.avgAccuracy <= 0.94 ? 69 : 0),
    evidence: (s) => [
      `${formatPercent(s.accuracy)} overall accuracy`,
      `${formatDecimal(s.overallPp)} pp on top of it`,
    ],
  },
  {
    style: {
      key: 'fc-anchor',
      name: 'The FC Anchor',
      tagline: 'Full combos most of the top list; the combo bar stays intact.',
    },
    match: (s) => (s.noMissShare >= 0.55 && s.ratedPlayCount >= 8 ? 68 : 0),
    evidence: (s) => [
      `${pct(s.noMissShare)} of top plays without a miss`,
      `Skill index ${formatNumber(s.index)} / 1000`,
    ],
  },
  {
    style: {
      key: 'wild-shooter',
      name: 'The Wild Shooter',
      tagline: 'Accuracy swings hard between plays; boom or bust on every map.',
    },
    match: (s) => (s.ratedPlayCount >= 8 && s.accStdDev >= 0.02 ? 67 : 0),
    evidence: (s) => [
      `${pct(s.avgAccuracy)} average accuracy`,
      `${pct(s.accStdDev)} swing between top plays`,
    ],
  },
  {
    style: {
      key: 'risk-taker',
      name: 'The Risk Taker',
      tagline: 'Drops misses constantly and keeps the accuracy anyway.',
    },
    match: (s) => (s.ratedPlayCount >= 8 && s.noMissShare <= 0.15 && s.avgAccuracy >= 0.95 ? 66 : 0),
    evidence: (s) => [
      `${pct(1 - s.noMissShare)} of top plays drop a miss`,
      `${pct(s.avgAccuracy)} average accuracy anyway`,
    ],
  },
  {
    style: {
      key: 'one-map-wonder',
      name: 'The One-Map Wonder',
      tagline: 'A single score carries most of the pp pool.',
    },
    match: (s) => (s.ratedPlayCount >= 6 && s.top1Share >= 0.3 ? 65 : 0),
    evidence: (s) => [
      `${pct(s.top1Share)} of the pool sits on rank 1`,
      `Top 10 holds ${pct(s.top10Share)}`,
    ],
  },
  {
    style: {
      key: 'comeback-kid',
      name: 'The Comeback Kid',
      tagline: 'Recent scores keep breaking into the top list.',
    },
    match: (s) => (s.freshness === 'fresh' && s.recent >= 10 && s.overlapShare >= 0.3 ? 64 : 0),
    evidence: (s) => [
      `${s.overlap} of the last ${s.recent} scores reached the top 50`,
      `${s.perWeek === null ? 'No weekly pace yet' : `${formatDecimal(s.perWeek)} plays per week`}`,
    ],
  },
  {
    style: {
      key: 'deep-pool',
      name: 'The Deep Pool',
      tagline: 'The pp is spread wide; no single score props the list up.',
    },
    match: (s) => (s.ratedPlayCount >= 20 && s.top10Share <= 0.55 ? 63 : 0),
    evidence: (s) => [
      `${pct(s.top10Share)} of pp comes from the top 10`,
      `${formatNumber(s.ratedPlayCount)} rated top plays`,
    ],
  },
  {
    style: {
      key: 'sprint-player',
      name: 'The Sprint Player',
      tagline: 'Plays in bursts: a stack of scores in a short window.',
    },
    match: (s) => (s.perWeek !== null && s.perWeek >= 25 ? 62 : 0),
    evidence: (s) => [
      `${formatDecimal(s.perWeek ?? 0)} plays per week`,
      `${formatNumber(s.recent)} scores in the recent window`,
    ],
  },
  {
    style: {
      key: 'dormant-legend',
      name: 'The Dormant Legend',
      tagline: 'A long history and a profile that has gone quiet.',
    },
    match: (s) => (s.freshness === 'dormant' && s.playcount >= 1500 ? 61 : 0),
    evidence: (s) => [
      `${formatNumber(s.playcount)} total plays`,
      'No scores inside the 45-day window',
    ],
  },
  {
    style: {
      key: 'weekend-warrior',
      name: 'The Weekend Warrior',
      tagline: 'A steady, unhurried pace instead of daily sessions.',
    },
    match: (s) => (s.perWeek !== null && s.perWeek >= 4 && s.perWeek <= 20 ? 60 : 0),
    evidence: (s) => [
      `${formatDecimal(s.perWeek ?? 0)} plays per week`,
      `${formatNumber(s.recent)} scores in the recent window`,
    ],
  },
  {
    style: {
      key: 'all-rounder',
      name: 'The All-Rounder',
      tagline: 'No axis runs away with the profile; the six sit close together.',
    },
    match: (s) => (s.ratedPlayCount >= 6 && s.spread < 12 ? 58 : 0),
    evidence: (s) => [
      `${s.spread} points between best and worst axis`,
      `Skill index ${formatNumber(s.index)} / 1000`,
    ],
  },
  {
    style: {
      key: 'one-axis-wonder',
      name: 'The One-Axis Wonder',
      tagline: 'One skill carries the profile and the rest trail behind.',
    },
    match: (s) => (s.ratedPlayCount >= 6 && s.spread >= 24 ? 58 : 0),
    evidence: (s) => [
      `${s.strongestLabel} leads ${s.weakestLabel} by ${s.spread} points`,
      `Skill index ${formatNumber(s.index)} / 1000`,
    ],
  },
  axisStyle('speed-demon', 'The Speed Demon', 'Top axis is speed: streams and pace are the strength.', 'speed'),
  axisStyle('aim-ace', 'The Aim Ace', 'Top axis is aim: raw cursor control over the map.', 'aim'),
  axisStyle('stamina-tank', 'The Stamina Tank', 'Top axis is stamina: long maps do not wear the play down.', 'stamina'),
  axisStyle('pattern-reader', 'The Pattern Reader', 'Top axis is reading: dense patterns stay legible.', 'reading'),
  axisStyle('precision-surgeon', 'The Precision Surgeon', 'Top axis is precision: tight spacing gets hit cleanly.', 'precision'),
  axisStyle('metronome', 'The Metronome', 'Top axis is consistency: the results barely wobble between plays.', 'consistency'),
  {
    style: {
      key: 'national-ace',
      name: 'The National Ace',
      tagline: 'Near the top of the country leaderboard.',
    },
    match: (s) => (s.countryRank !== null && s.countryRank <= 5 ? 59 : 0),
    evidence: (s) => [
      `Country rank #${formatNumber(s.countryRank ?? 0)}`,
      s.globalRank !== null ? `Global rank #${formatNumber(s.globalRank)}` : 'Unranked globally',
    ],
  },
  {
    style: {
      key: 'top-thousand',
      name: 'The Top Thousand',
      tagline: 'Inside the global top 1000, where the ranked crowd thins out.',
    },
    match: (s) => (s.globalRank !== null && s.globalRank <= 1000 ? 59 : 0),
    evidence: (s) => [
      `Global rank #${formatNumber(s.globalRank ?? 0)}`,
      `${formatDecimal(s.overallPp)} pp overall`,
    ],
  },
  {
    style: {
      key: 'career-grinder',
      name: 'The Career Grinder',
      tagline: 'Play count in the tens of thousands; volume is the method.',
    },
    match: (s) => (s.playcount >= 30000 ? 59 : 0),
    evidence: (s) => [
      `${formatNumber(s.playcount)} total plays`,
      `${formatNumber(s.ratedPlayCount)} rated top plays`,
    ],
  },
  {
    style: {
      key: 'steady-climber',
      name: 'The Steady Climber',
      tagline: 'No single habit stands out yet; the profile is still forming.',
    },
    match: () => 1,
    evidence: (s) => [
      `${formatDecimal(s.overallPp)} pp overall`,
      `Skill index ${formatNumber(s.index)} / 1000`,
    ],
  },
];

function axisStyle(key: string, name: string, tagline: string, axis: string): StyleCandidate {
  return {
    style: { key, name, tagline },
    match: (s) => (s.ratedPlayCount >= 3 && s.strongestLabel.toLowerCase() === axis ? 57 : 0),
    evidence: (s) => [
      `${s.strongestLabel} is the top axis at ${s.strongestValue} / 100`,
      `Weakest: ${s.weakestLabel} at ${s.weakestValue} / 100`,
    ],
  };
}

/** The full catalogue, exposed so tests and docs can count the variety. */
export const PLAY_STYLE_CATALOGUE: readonly PlayStyle[] = CANDIDATES.map(
  (candidate) => candidate.style,
);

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
