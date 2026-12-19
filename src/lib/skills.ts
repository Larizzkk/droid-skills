import type { DroidProfile, DroidScore } from '../types/osudroid';
import { getModSummary, normalizeMods, type ModSummary } from './mods';

export type SkillKey = 'aim' | 'speed' | 'stamina' | 'reading' | 'precision' | 'consistency';

export interface SkillMeta {
  key: SkillKey;
  label: string;
  shortLabel: string;
  color: string;
  description: string;
  archetype: string;
  archetypeBlurb: string;
  advice: string;
}

export const SKILL_META: readonly SkillMeta[] = [
  {
    key: 'aim',
    label: 'Aim',
    shortLabel: 'Aim',
    color: '#f472b6',
    description:
      'How cleanly you hit targets. Built from overall PP, accuracy in your top plays, and small bonuses for HR and HD.',
    archetype: 'Sharpshooter',
    archetypeBlurb: 'Your best results come on maps that reward precise cursor control.',
    advice:
      'Play maps 10-15% above your usual PP range and keep accuracy at 97% or higher. Move up when those scores hold.',
  },
  {
    key: 'speed',
    label: 'Speed',
    shortLabel: 'Speed',
    color: '#7aa2ff',
    description:
      'How often your best plays use a faster clock: DT, NC, or CS with a rate above 1. Slower mods and EZ pull this score down.',
    archetype: 'Sprinter',
    archetypeBlurb: 'You do your best work when the map moves faster.',
    advice:
      'Add DT, NC, or CS x1.2-1.3 to maps you already know. Keep accuracy above 95% before you push the rate.',
  },
  {
    key: 'stamina',
    label: 'Stamina',
    shortLabel: 'Stamina',
    color: '#fbbf24',
    description:
      'How well you finish a map. Based on the share of top plays with no misses and how much combo you keep.',
    archetype: 'Marathoner',
    archetypeBlurb: 'You hold your pace through long patterns and lose less near the end.',
    advice:
      'Pick maps that run longer than your usual picks and finish them clean. One full-combo run is worth more than a new PP peak.',
  },
  {
    key: 'reading',
    label: 'Reading',
    shortLabel: 'Reading',
    color: '#c4b5fd',
    description:
      'How well you read patterns. HD, HR, and higher rates add to it; EZ lowers it because the notes get easier to see.',
    archetype: 'Pathfinder',
    archetypeBlurb: 'You stay calm on patterns that ask you to read ahead.',
    advice:
      'Try HD and HR on maps you find comfortable. When accuracy settles, raise the rate by 5-10%.',
  },
  {
    key: 'precision',
    label: 'Precision',
    shortLabel: 'Precision',
    color: '#5eead4',
    description:
      'Weighted accuracy across your top 25 plays and how often you miss. EZ lowers the score a little because it makes notes bigger.',
    archetype: 'Marksman',
    archetypeBlurb: 'You win rounds with clean hits and few misses.',
    advice:
      'Drop the tempo and play 10 maps at 97%+ accuracy. Watch bad hits and misses: they cost you the most.',
  },
  {
    key: 'consistency',
    label: 'Consistency',
    shortLabel: 'Consistency',
    color: '#fb923c',
    description:
      'How even your results are: the spread of accuracy across top plays and the share of scores with no misses.',
    archetype: 'Metronome',
    archetypeBlurb: 'Your results rarely fall off. You hold the same level from map to map.',
    advice:
      'Rotate 5-7 maps of similar difficulty. Chasing a new PP peak every day pays less than repeating a level you can hit.',
  },
] as const;

export type SkillMap = Record<SkillKey, SkillMeta>;
export const SKILLS_BY_KEY = Object.fromEntries(
  SKILL_META.map((skill) => [skill.key, skill]),
) as SkillMap;

export interface SkillScore {
  key: SkillKey;
  label: string;
  shortLabel: string;
  value: number;
  color: string;
  description: string;
}

export interface SkillAnalysis {
  skills: SkillScore[];
  index: number;
  strongest: SkillScore;
  weakest: SkillScore;
  archetype: string;
  archetypeBlurb: string;
  advice: string;
  ratedPlayCount: number;
  spread: number;
}

export const BASE_SCALE = 3200;
export const BASE_EXPONENT = 0.72;
export const TOP_PLAYS_FOR_SKILLS = 25;
export const WEIGHT_DECAY = 0.94;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

export function normalizeAccuracy(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return clamp01(value > 1 ? value / 100 : value);
}

export function ppBase(pp: number): number {
  if (!Number.isFinite(pp) || pp <= 0) return 0;
  return 100 * (1 - Math.exp(-Math.pow(pp / BASE_SCALE, BASE_EXPONENT)));
}

interface RatedPlay {
  score: DroidScore;
  pp: number;
  accuracy: number;
  mods: ModSummary;
  weight: number;
  judgements: number;
  missRate: number;
  comboFill: number;
  noMiss: boolean;
}

function getJudgementCount(score: DroidScore): number {
  return (
    (score.MapGeki ?? 0) +
    (score.MapPerfect ?? 0) +
    (score.MapKatu ?? 0) +
    (score.MapGood ?? 0) +
    (score.MapBad ?? 0) +
    (score.MapMiss ?? 0)
  );
}

function zeroAnalysis(): SkillAnalysis {
  const skills = SKILL_META.map((meta) => ({
    key: meta.key,
    label: meta.label,
    shortLabel: meta.shortLabel,
    value: 0,
    color: meta.color,
    description: meta.description,
  }));

  const firstSkill = skills[0]!;

  return {
    skills,
    index: 0,
    strongest: firstSkill,
    weakest: firstSkill,
    archetype: 'Nothing to score yet',
    archetypeBlurb: 'There are no rated plays in the top 50 yet. Play a map, refresh the profile, and the axes will fill in.',
    advice: 'Start with any map that awards PP. The first score gives the formula something to work with.',
    ratedPlayCount: 0,
    spread: 0,
  };
}

/** Keeps only the plays the axes are scored from: rated, valid, best first. */
function selectRatedPlays(profile: DroidProfile): DroidScore[] {
  return (profile.Top50Plays ?? [])
    .filter(
      (score) =>
        typeof score?.MapPP === 'number' &&
        Number.isFinite(score.MapPP) &&
        score.MapPP > 0 &&
        typeof score.MapAccuracy === 'number' &&
        Number.isFinite(score.MapAccuracy),
    )
    .sort((a, b) => b.MapPP - a.MapPP)
    .slice(0, TOP_PLAYS_FOR_SKILLS);
}

/** Adds the per-play numbers the signals are averaged from, ranked by PP. */
function toRatedPlays(top: DroidScore[]): RatedPlay[] {
  return top.map((score, index) => {
    const judgements = getJudgementCount(score);
    const misses = Math.max(0, score.MapMiss ?? 0);

    return {
      score,
      pp: score.MapPP,
      accuracy: normalizeAccuracy(score.MapAccuracy),
      mods: getModSummary(score),
      weight: Math.pow(WEIGHT_DECAY, index),
      judgements,
      missRate: judgements > 0 ? misses / judgements : 0,
      comboFill:
        judgements > 0 && Number.isFinite(score.MapCombo)
          ? clamp01(score.MapCombo / judgements)
          : 0,
      noMiss: misses === 0,
    };
  });
}

/**
 * The weighted inputs every axis reads from. A profile with few rated plays
 * gets pulled toward 0.5 here (`withNeutral`), so a single score cannot look
 * like a settled reading.
 */
interface SkillSignals {
  base: number;
  accuracyQuality: number;
  hiddenShare: number;
  hardRockShare: number;
  easyShare: number;
  flashlightShare: number;
  speedModShare: number;
  speedSignal: number;
  enduranceSignal: number;
  consistencySignal: number;
  precisionQuality: number;
}

function computeSignals(profile: DroidProfile, plays: RatedPlay[]): SkillSignals {
  const totalWeight = plays.reduce((sum, play) => sum + play.weight, 0);
  const average = (value: (play: RatedPlay) => number): number =>
    plays.reduce((sum, play) => sum + play.weight * value(play), 0) / totalWeight;

  const sample = clamp01(plays.length / 10);
  const withNeutral = (signal: number): number => sample * signal + (1 - sample) * 0.5;

  const weightedAccuracy = average((play) => play.accuracy);
  const accuracyStdDev = Math.sqrt(
    average((play) => Math.pow(play.accuracy - weightedAccuracy, 2)),
  );
  const weightedMissRate = average((play) => play.missRate);
  const weightedPp = average((play) => play.pp);

  const anchorPP =
    Number.isFinite(profile.OverallPP) && profile.OverallPP > 0 ? profile.OverallPP : weightedPp;

  const noMissRate = average((play) => (play.noMiss ? 1 : 0));
  const accStability = 1 - clamp01(accuracyStdDev / 0.06);
  const accuracyQuality = clamp01((weightedAccuracy - 0.8) / 0.19);
  const missQuality = 1 - clamp01(weightedMissRate / 0.02);

  return {
    base: ppBase(anchorPP),
    accuracyQuality,
    hiddenShare: average((play) => (play.mods.hasHidden ? 1 : 0)),
    hardRockShare: average((play) => (play.mods.hasHardRock ? 1 : 0)),
    easyShare: average((play) => (play.mods.hasEasy ? 1 : 0)),
    flashlightShare: average((play) => (play.mods.hasFlashlight ? 1 : 0)),
    speedModShare: average((play) => (play.mods.hasSpeed ? 1 : 0)),
    speedSignal: average((play) => clamp01((play.mods.rate - 1) / 0.8)),
    enduranceSignal: withNeutral(0.5 * noMissRate + 0.5 * average((play) => play.comboFill)),
    consistencySignal: withNeutral(0.6 * accStability + 0.4 * noMissRate),
    precisionQuality: 0.75 * accuracyQuality + 0.25 * missQuality,
  };
}

/** Turns the signals into the raw 0-100 axis values, before clamping. */
function scoreAxes(signals: SkillSignals): Record<SkillKey, number> {
  const { base } = signals;
  const {
    accuracyQuality,
    hiddenShare,
    hardRockShare,
    easyShare,
    flashlightShare,
    speedModShare,
    speedSignal,
    enduranceSignal,
    consistencySignal,
    precisionQuality,
  } = signals;

  return {
    aim:
      base *
      (0.84 +
        0.16 * accuracyQuality +
        0.04 * hardRockShare +
        0.02 * hiddenShare -
        0.03 * easyShare),
    speed:
      base * (0.82 + 0.18 * speedSignal + 0.04 * speedModShare - 0.04 * easyShare),
    stamina: base * (0.8 + 0.2 * enduranceSignal),
    reading:
      base *
      (0.82 +
        0.11 * hiddenShare +
        0.07 * hardRockShare +
        0.1 * speedSignal +
        0.02 * flashlightShare -
        0.16 * easyShare),
    precision: base * (0.62 + 0.38 * precisionQuality) * (1 - 0.08 * easyShare),
    consistency: base * (0.74 + 0.26 * consistencySignal),
  };
}

export function analyzeProfile(profile: DroidProfile): SkillAnalysis {
  const top = selectRatedPlays(profile);
  if (top.length === 0) return zeroAnalysis();

  const plays = toRatedPlays(top);
  const signals = computeSignals(profile, plays);
  const raw = scoreAxes(signals);

  const skills: SkillScore[] = SKILL_META.map((meta) => ({
    key: meta.key,
    label: meta.label,
    shortLabel: meta.shortLabel,
    value: clamp(Math.round(raw[meta.key]), 0, 100),
    color: meta.color,
    description: meta.description,
  }));

  const ranked = [...skills].sort((a, b) => b.value - a.value || a.key.localeCompare(b.key));
  const strongest = ranked[0]!;
  const weakest = ranked[ranked.length - 1]!;
  const strongestMeta = SKILLS_BY_KEY[strongest.key];
  const spread = strongest.value - weakest.value;
  const isBalanced = spread < 12;

  const index = Math.round(
    (skills.reduce((sum, skill) => sum + skill.value, 0) / skills.length) * 10,
  );

  return {
    skills,
    index,
    strongest,
    weakest,
    archetype: isBalanced ? 'All-rounder' : strongestMeta.archetype,
    archetypeBlurb: isBalanced
      ? 'All six axes sit close together. You develop different parts of the game at a similar pace.'
      : strongestMeta.archetypeBlurb,
    advice: SKILLS_BY_KEY[weakest.key].advice,
    ratedPlayCount: plays.length,
    spread,
  };
}

export function countUniqueMods(scores: DroidScore[]): string[] {
  const names = new Set<string>();
  for (const score of scores) {
    for (const mod of normalizeMods(score.Mods)) names.add(mod.acronym);
  }
  return [...names];
}
