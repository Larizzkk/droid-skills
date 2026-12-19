import { describe, expect, it } from 'vitest';
import {
  freshnessLabel,
  getActivityProfile,
  getJudgementProfile,
  getPpDecay,
} from './insights';
import { makeProfile, makeScore } from '../test/fixtures';

describe('getJudgementProfile', () => {
  it('adds up the counters and turns them into ratios', () => {
    const profile = getJudgementProfile([
      makeScore({ MapGeki: 100, MapPerfect: 300, MapKatu: 40, MapGood: 40, MapBad: 10, MapMiss: 10, MapCombo: 480 }),
      makeScore({ MapGeki: 50, MapPerfect: 350, MapKatu: 50, MapGood: 40, MapBad: 5, MapMiss: 5, MapCombo: 400 }),
    ]);

    expect(profile.scores).toBe(2);
    expect(profile.counts).toEqual({
      geki: 150,
      perfect: 650,
      katu: 90,
      good: 80,
      bad: 15,
      miss: 15,
    });
    expect(profile.hitRatio).toBeCloseTo(800 / 1000, 5);
    expect(profile.missRatio).toBeCloseTo(15 / 1000, 5);
    expect(profile.badRatio).toBeCloseTo(15 / 1000, 5);
    expect(profile.comboRatio).toBe(0);
    expect(profile.averageCombo).toBeCloseTo(440, 5);
    expect(Object.values(profile.shares).reduce((sum, value) => sum + value, 0)).toBeCloseTo(1, 5);
  });

  it('counts a miss-free score as a combo run and skips scores without data', () => {
    const profile = getJudgementProfile([
      makeScore({ MapGeki: 0, MapPerfect: 500, MapMiss: 0, MapCombo: 500 }),
      makeScore({ MapGeki: null, MapPerfect: null, MapKatu: null, MapGood: null, MapBad: null, MapMiss: null }),
      makeScore({ MapGeki: 0, MapPerfect: 400, MapMiss: 3, MapCombo: 320 }),
    ]);

    expect(profile.scores).toBe(2);
    expect(profile.comboRatio).toBeCloseTo(0.5, 5);
    expect(profile.missRatio).toBeCloseTo(3 / 933, 5);
    expect(profile.averageCombo).toBeCloseTo(410, 5);
  });

  it('returns zeroes for an empty list instead of NaN', () => {
    const profile = getJudgementProfile([]);

    expect(profile.scores).toBe(0);
    expect(profile.hitRatio).toBe(0);
    expect(profile.missRatio).toBe(0);
    expect(profile.comboRatio).toBe(0);
    expect(profile.averageCombo).toBe(0);
  });
});

describe('getPpDecay', () => {
  it('ranks the plays by PP and reports how fast the pool drains', () => {
    const decay = getPpDecay([
      makeScore({ ScoreId: 1, MapPP: 100 }),
      makeScore({ ScoreId: 2, MapPP: 400 }),
      makeScore({ ScoreId: 3, MapPP: 300 }),
      makeScore({ ScoreId: 4, MapPP: 200 }),
    ]);

    expect(decay.total).toBe(1000);
    expect(decay.average).toBe(250);
    expect(decay.median).toBeCloseTo(250, 5);
    expect(decay.points.map((point) => point.rank)).toEqual([1, 2, 3, 4]);
    expect(decay.points.map((point) => point.pp)).toEqual([400, 300, 200, 100]);
    expect(decay.points[0]?.share ?? 0).toBeCloseTo(0.4, 5);
    expect(decay.points[0]?.cumulative ?? 0).toBeCloseTo(0.4, 5);
    expect(decay.points[3]?.cumulative ?? 0).toBeCloseTo(1, 5);
    expect(decay.top1).toBeCloseTo(0.4, 5);
    expect(decay.top5).toBeCloseTo(1, 5);
    expect(decay.top10).toBeCloseTo(1, 5);
    expect(decay.top25).toBeCloseTo(1, 5);
  });

  it('ignores plays without PP and returns an empty curve when nothing is left', () => {
    const decay = getPpDecay([
      makeScore({ ScoreId: 1, MapPP: Number.NaN }),
      makeScore({ ScoreId: 2, MapPP: 0 }),
      makeScore({ ScoreId: 3, MapPP: 250 }),
    ]);

    expect(decay.total).toBe(250);
    expect(decay.points).toHaveLength(1);

    expect(getPpDecay([])).toMatchObject({ total: 0, points: [], top1: 0, top25: 0 });
  });
});

describe('getActivityProfile', () => {
  const now = new Date('2026-12-18T12:00:00.000Z');

  it('measures how much of the recent window already reached the top 50', () => {
    const recent = [
      makeScore({ ScoreId: 7, PlayedDate: '2026-12-17T12:00:00.000Z' }),
      makeScore({ ScoreId: 8, PlayedDate: '2026-12-10T12:00:00.000Z' }),
      makeScore({ ScoreId: 9, PlayedDate: '2026-12-01T12:00:00.000Z' }),
    ];
    const profile = getActivityProfile(
      makeProfile({ Last50Scores: recent, Top50Plays: [makeScore({ ScoreId: 7 })] }),
      now,
    );

    expect(profile.recent).toBe(3);
    expect(profile.top).toBe(1);
    expect(profile.overlap).toBe(1);
    expect(profile.overlapShare).toBeCloseTo(1 / 3, 5);
    expect(profile.daysSinceLastPlay).toBeCloseTo(1, 5);
    expect(profile.freshness).toBe('fresh');
    expect(profile.windowDays).toBeCloseTo(16, 5);
    expect(profile.perWeek).toBeCloseTo((3 / 16) * 7, 5);
    expect(profile.lastPlayedAt?.toISOString()).toBe('2026-12-17T12:00:00.000Z');
  });

  it('groups the recent window by effective clock', () => {
    const recent = [
      makeScore({ ScoreId: 1, PlayedDate: '2026-12-18T01:00:00.000Z' }),
      makeScore({ ScoreId: 2, PlayedDate: '2026-12-18T04:00:00.000Z' }),
      makeScore({
        ScoreId: 3,
        PlayedDate: '2026-12-18T06:00:00.000Z',
        Mods: [{ acronym: 'DT' }],
      }),
      makeScore({
        ScoreId: 4,
        PlayedDate: '2026-12-18T09:00:00.000Z',
        Mods: [{ acronym: 'CS', settings: { rateMultiplier: 1.3 } }],
      }),
    ];

    const profile = getActivityProfile(makeProfile({ Last50Scores: recent }), now);

    expect(profile.rates).toEqual([
      { rate: 1, count: 2, share: 0.5 },
      { rate: 1.5, count: 1, share: 0.25 },
      { rate: 1.3, count: 1, share: 0.25 },
    ]);
    // The window spans hours rather than days, so there is no weekly pace yet.
    expect(profile.windowDays).toBeNull();
    expect(profile.perWeek).toBeNull();
    expect(profile.overlap).toBe(0);
    expect(profile.freshness).toBe('fresh');
  });

  it('buckets how long ago the last play happened', () => {
    const lastPlay = (date: string) =>
      getActivityProfile(makeProfile({ Last50Scores: [makeScore({ PlayedDate: date })] }), now);

    expect(lastPlay('2026-12-17T00:00:00.000Z').freshness).toBe('fresh');
    expect(lastPlay('2026-12-12T00:00:00.000Z').freshness).toBe('recent');
    expect(lastPlay('2026-11-20T00:00:00.000Z').freshness).toBe('stale');
    expect(lastPlay('2026-09-01T00:00:00.000Z').freshness).toBe('dormant');
  });

  it('files a score under one family, preferring the clock change', () => {
    const profile = getActivityProfile(
      makeProfile({
        Last50Scores: [
          makeScore({ ScoreId: 1, Mods: [{ acronym: 'DT' }, { acronym: 'HD' }] }),
          makeScore({ ScoreId: 2, Mods: [{ acronym: 'HR' }] }),
          makeScore({ ScoreId: 3, Mods: null }),
        ],
      }),
      now,
    );

    expect(profile.families).toEqual([
      { family: 'difficulty', count: 1, share: 1 / 3 },
      { family: 'none', count: 1, share: 1 / 3 },
      { family: 'speed', count: 1, share: 1 / 3 },
    ]);
  });

  it('stays empty and honest when the profile has no recent scores', () => {
    const profile = getActivityProfile(makeProfile(), now);

    expect(profile.recent).toBe(0);
    expect(profile.freshness).toBe('unknown');
    expect(profile.daysSinceLastPlay).toBeNull();
    expect(profile.windowDays).toBeNull();
    expect(profile.perWeek).toBeNull();
    expect(profile.rates).toEqual([]);
    expect(profile.families).toEqual([]);
  });
});

describe('freshnessLabel', () => {
  it('maps every bucket to a plain sentence', () => {
    expect(freshnessLabel('fresh')).toBe('Playing right now');
    expect(freshnessLabel('recent')).toBe('Active this week');
    expect(freshnessLabel('stale')).toBe('Quiet for a while');
    expect(freshnessLabel('dormant')).toBe('Long break');
    expect(freshnessLabel('unknown')).toBe('No recent scores');
  });
});
