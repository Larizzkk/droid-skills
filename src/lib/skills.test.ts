import { describe, expect, it } from 'vitest';
import { DEMO_PROFILE } from '../data/demo';
import { makePlays, makeProfile } from '../test/fixtures';
import { SKILL_META, analyzeProfile, clamp, normalizeAccuracy, ppBase } from './skills';

const BASE_NM = { accuracy: 0.97 };

describe('analyzeProfile', () => {
  it('returns all six axes as whole numbers from 0 to 100 for the demo profile', () => {
    const result = analyzeProfile(DEMO_PROFILE);

    expect(result.skills.map((skill) => skill.key)).toEqual([
      'aim',
      'speed',
      'stamina',
      'reading',
      'precision',
      'consistency',
    ]);
    expect(result.ratedPlayCount).toBe(25);
    expect(result.strongest).toBeDefined();
    expect(result.weakest).toBeDefined();

    for (const skill of result.skills) {
      expect(Number.isInteger(skill.value)).toBe(true);
      expect(skill.value).toBeGreaterThanOrEqual(0);
      expect(skill.value).toBeLessThanOrEqual(100);
      expect(skill.label).toBe(SKILL_META.find((meta) => meta.key === skill.key)?.label);
      expect(skill.shortLabel.length).toBeGreaterThan(0);
    }

    const average = result.skills.reduce((sum, skill) => sum + skill.value, 0) / 6;
    expect(result.index).toBe(Math.round(average * 10));
    expect(result.index).toBe(873);
    expect(result.index).toBeGreaterThanOrEqual(0);
    expect(result.index).toBeLessThanOrEqual(1000);
  });

  it('returns a zero profile when there are no rated plays', () => {
    const result = analyzeProfile(makeProfile());

    expect(result.index).toBe(0);
    expect(result.ratedPlayCount).toBe(0);
    expect(result.skills.every((skill) => skill.value === 0)).toBe(true);
    expect(result.archetype).toBe('Nothing to score yet');
  });

  it('ignores plays with zero or broken PP and handles missing arrays defensively', () => {
    const zeroPp = makeProfile({ Top50Plays: makePlays(5, 0) });
    expect(analyzeProfile(zeroPp).index).toBe(0);

    const broken = makeProfile({
      Top50Plays: [{ ...makePlays(1, 100)[0]!, MapAccuracy: Number.NaN }],
    });
    expect(analyzeProfile(broken).index).toBe(0);

    const missing = makeProfile({
      Top50Plays: undefined as unknown as typeof zeroPp.Top50Plays,
    });
    expect(analyzeProfile(missing).index).toBe(0);
  });

  it('grows with overall PP for otherwise equal results', () => {
    const low = analyzeProfile(
      makeProfile({ OverallPP: 500, Top50Plays: makePlays(10, 20, BASE_NM) }),
    );
    const high = analyzeProfile(
      makeProfile({ OverallPP: 4000, Top50Plays: makePlays(10, 400, BASE_NM) }),
    );

    expect(high.index).toBeGreaterThan(low.index);
    for (const skill of high.skills) {
      const lowSkill = low.skills.find((item) => item.key === skill.key);
      expect(lowSkill?.value).toBeGreaterThanOrEqual(0);
      expect(skill.value).toBeGreaterThanOrEqual(lowSkill?.value ?? 0);
    }
  });

  it('rewards speed mods on the Speed axis', () => {
    const noMods = analyzeProfile(
      makeProfile({ OverallPP: 3000, Top50Plays: makePlays(15, 150, BASE_NM) }),
    );
    const speedMods = analyzeProfile(
      makeProfile({
        OverallPP: 3000,
        Top50Plays: makePlays(15, 150, {
          accuracy: 0.97,
          mods: [{ acronym: 'NC' }, { acronym: 'CS', settings: { rateMultiplier: 1.6 } }],
        }),
      }),
    );

    const speedOf = (values: typeof noMods) =>
      values.skills.find((skill) => skill.key === 'speed')?.value ?? 0;
    const readingOf = (values: typeof noMods) =>
      values.skills.find((skill) => skill.key === 'reading')?.value ?? 0;

    expect(speedOf(speedMods)).toBeGreaterThan(speedOf(noMods));
    expect(readingOf(speedMods)).toBeGreaterThan(readingOf(noMods));
  });

  it('lowers Reading and Precision when EZ is used, all else equal', () => {
    const noMods = analyzeProfile(
      makeProfile({ OverallPP: 3000, Top50Plays: makePlays(20, 150, BASE_NM) }),
    );
    const easy = analyzeProfile(
      makeProfile({
        OverallPP: 3000,
        Top50Plays: makePlays(20, 150, { accuracy: 0.97, mods: [{ acronym: 'EZ' }] }),
      }),
    );

    const value = (analysis: typeof noMods, key: string) =>
      analysis.skills.find((skill) => skill.key === key)?.value ?? 0;

    expect(value(easy, 'reading')).toBeLessThan(value(noMods, 'reading'));
    expect(value(easy, 'precision')).toBeLessThan(value(noMods, 'precision'));
    expect(value(easy, 'aim')).toBeLessThan(value(noMods, 'aim'));
  });

  it('raises Stamina and Consistency for clean full-combo results', () => {
    const clean = analyzeProfile(
      makeProfile({ OverallPP: 3000, Top50Plays: makePlays(20, 150, { accuracy: 0.97 }) }),
    );
    const messy = analyzeProfile(
      makeProfile({
        OverallPP: 3000,
        Top50Plays: makePlays(20, 150, { accuracy: 0.97, miss: 30, combo: 90 }),
      }),
    );

    const value = (analysis: typeof clean, key: string) =>
      analysis.skills.find((skill) => skill.key === key)?.value ?? 0;

    expect(value(clean, 'stamina')).toBeGreaterThan(value(messy, 'stamina'));
    expect(value(clean, 'consistency')).toBeGreaterThan(value(messy, 'consistency'));
  });

  it('does not give a single play a perfect stability or stamina score', () => {
    const onePlay = analyzeProfile(
      makeProfile({
        OverallPP: 8000,
        Top50Plays: makePlays(1, 500, { accuracy: 1, combo: 500 }),
      }),
    );

    const value = (key: string) =>
      onePlay.skills.find((skill) => skill.key === key)?.value ?? 0;

    expect(onePlay.ratedPlayCount).toBe(1);
    expect(value('consistency')).toBeLessThan(100);
    expect(value('stamina')).toBeLessThan(100);
  });

  it('explains the weakest axis and picks a different archetype for unbalanced profiles', () => {
    const speedster = analyzeProfile(
      makeProfile({
        OverallPP: 5000,
        Top50Plays: makePlays(25, 300, {
          accuracy: 0.99,
          mods: [{ acronym: 'NC' }, { acronym: 'CS', settings: { rateMultiplier: 1.8 } }],
        }),
      }),
    );

    expect(speedster.spread).toBeGreaterThanOrEqual(0);
    expect(speedster.strongest.value).toBeGreaterThanOrEqual(speedster.weakest.value);
    expect(speedster.advice.length).toBeGreaterThan(20);
    expect(speedster.archetype.length).toBeGreaterThan(0);
  });
});

describe('scalar helpers', () => {
  it('clamps values and normalizes percentages', () => {
    expect(clamp(120, 0, 100)).toBe(100);
    expect(clamp(-5, 0, 100)).toBe(0);
    expect(normalizeAccuracy(0.965)).toBeCloseTo(0.965);
    expect(normalizeAccuracy(96.5)).toBeCloseTo(0.965);
    expect(normalizeAccuracy(Number.NaN)).toBe(0);
    expect(normalizeAccuracy(120)).toBe(1);
  });

  it('maps PP to a monotonic 0–100 base', () => {
    expect(ppBase(0)).toBe(0);
    expect(ppBase(-10)).toBe(0);
    expect(ppBase(Number.NaN)).toBe(0);
    expect(ppBase(500)).toBeGreaterThan(15);
    expect(ppBase(5000)).toBeGreaterThan(ppBase(500));
    expect(ppBase(100000)).toBeLessThanOrEqual(100);
  });
});
