import { describe, expect, it } from 'vitest';
import { makeScore } from '../test/fixtures';
import {
  OTHER_GRADE_COLOR,
  getAccuracyTrend,
  getGradeBreakdown,
  getModUsage,
  getPpConcentration,
  gradeColor,
  niceDomain,
  normalizeGrade,
  parseMapTitle,
} from './charts';

describe('parseMapTitle', () => {
  it('parses artist, title with parentheses, mapper and difficulty', () => {
    expect(parseMapTitle('Artist - Song (feat. Guest) (Mapper) [Extra]')).toEqual({
      artist: 'Artist',
      title: 'Song (feat. Guest)',
      mapper: 'Mapper',
      difficulty: 'Extra',
    });
  });

  it('falls back when brackets or parentheses are missing', () => {
    expect(parseMapTitle('Artist - Title')).toEqual({
      artist: 'Artist',
      title: 'Title',
      mapper: 'unknown mapper',
      difficulty: 'Unrated',
    });
    expect(parseMapTitle('Just a title')).toEqual({
      artist: 'Beatmap',
      title: 'Just a title',
      mapper: 'unknown mapper',
      difficulty: 'Unrated',
    });
  });

  it('handles empty input without throwing', () => {
    expect(parseMapTitle('')).toMatchObject({ title: 'Untitled', difficulty: 'Unrated' });
    expect(parseMapTitle(null as unknown as string).title).toBe('Untitled');
  });
});

describe('grades', () => {
  it('normalizes common grade aliases', () => {
    expect(normalizeGrade('ss')).toBe('X');
    expect(normalizeGrade('SSH')).toBe('XH');
    expect(normalizeGrade(' s ')).toBe('S');
    expect(normalizeGrade(null)).toBe('D');
    expect(gradeColor('S')).toBe('#5eead4');
    expect(gradeColor('unknown')).toBe(OTHER_GRADE_COLOR);
  });

  it('builds a share breakdown with known grades first and an "other" bucket', () => {
    const scores = ['S', 'S', 'S', 'A', 'SH', '???'].map((rank, index) =>
      makeScore({ ScoreId: index + 1, MapRank: rank }),
    );
    const breakdown = getGradeBreakdown(scores);

    expect(breakdown.map((segment) => segment.grade)).toEqual(['SH', 'S', 'A', 'Other']);
    expect(breakdown.find((segment) => segment.grade === 'S')).toMatchObject({ count: 3, share: 0.5 });
    expect(breakdown.reduce((sum, segment) => sum + segment.share, 0)).toBeCloseTo(1);
    expect(getGradeBreakdown([])).toEqual([]);
  });
});

describe('niceDomain', () => {
  it('falls back to a readable window when there is no data', () => {
    expect(niceDomain([])).toEqual({ min: 0.8, max: 1 });
  });

  it('keeps a four-point floor under a tight spread', () => {
    const domain = niceDomain([0.95, 0.955]);

    expect(domain.min).toBeLessThanOrEqual(0.95);
    expect(domain.max).toBeGreaterThanOrEqual(0.955);
    expect(domain.max - domain.min).toBeCloseTo(0.04, 5);
  });

  it('stays inside the 0..1 accuracy range', () => {
    expect(niceDomain([0.01, 0.99])).toEqual({ min: 0, max: 1 });
    expect(niceDomain([0])).toEqual({ min: 0, max: 0.04 });
  });
});

describe('getAccuracyTrend', () => {
  it('sorts chronologically, normalizes percentages and drops empty accuracy', () => {
    const scores = [
      makeScore({ ScoreId: 1, MapAccuracy: 0.95, PlayedDate: '2026-12-03T10:00:00.000Z' }),
      makeScore({ ScoreId: 2, MapAccuracy: 0, PlayedDate: '2026-12-02T10:00:00.000Z' }),
      makeScore({ ScoreId: 3, MapAccuracy: 97.5, PlayedDate: '2026-12-01T10:00:00.000Z' }),
      makeScore({ ScoreId: 4, MapAccuracy: 0.96, PlayedDate: '2026-12-04T10:00:00.000Z' }),
    ];

    const trend = getAccuracyTrend(scores, 50);

    expect(trend).toHaveLength(3);
    expect(trend.map((point) => point.accuracy)).toEqual([0.975, 0.95, 0.96]);
    expect(trend.map((point) => point.date?.toISOString())).toEqual([
      '2026-12-01T10:00:00.000Z',
      '2026-12-03T10:00:00.000Z',
      '2026-12-04T10:00:00.000Z',
    ]);
  });

  it('keeps the latest points when limited and supports invalid dates/empty lists', () => {
    const scores = [1, 2, 3, 4].map((day) =>
      makeScore({ ScoreId: day, MapAccuracy: 0.9 + day / 100, PlayedDate: `2026-12-0${day}T10:00:00.000Z` }),
    );
    const limited = getAccuracyTrend(scores, 2).map((point) => point.accuracy);
    expect(limited).toHaveLength(2);
    expect(limited[0]).toBeCloseTo(0.93);
    expect(limited[1]).toBeCloseTo(0.94);
    expect(getAccuracyTrend([], 50)).toEqual([]);

    const invalid = getAccuracyTrend([
      makeScore({ MapAccuracy: 0.95, PlayedDate: 'not-a-date' }),
    ]);
    expect(invalid[0]?.date).toBeNull();
  });
});

describe('getModUsage', () => {
  it('counts unique mods per score, merges NC into DT/NC and includes modless plays in the denominator', () => {
    const scores = [
      makeScore({ ScoreId: 1, Mods: [{ acronym: 'NC' }, { acronym: 'HD' }, { acronym: 'HD' }], MapPP: 100 }),
      makeScore({
        ScoreId: 2,
        Mods: [{ acronym: 'DT' }, { acronym: 'CS', settings: { rateMultiplier: 1.3 } }, { acronym: 'HD' }],
        MapPP: 200,
      }),
      makeScore({ ScoreId: 3, Mods: [], MapPP: 50 }),
      makeScore({ ScoreId: 4, Mods: [{ acronym: 'HT' }], MapPP: 25 }),
    ];
    const usage = getModUsage(scores);
    const byName = Object.fromEntries(usage.map((mod) => [mod.name, mod]));

    expect(usage).toHaveLength(4);
    expect(byName['DT/NC']).toMatchObject({ count: 2, share: 0.5, pp: 300 });
    expect(byName.HD).toMatchObject({ count: 2, share: 0.5, pp: 300 });
    expect(byName.CS).toMatchObject({ count: 1, share: 0.25, pp: 200 });
    expect(byName['HT/DC']).toMatchObject({ count: 1, share: 0.25, pp: 25 });
    expect(getModUsage([])).toEqual([]);
  });
});

describe('getPpConcentration', () => {
  it('returns the share of PP that comes from the best N plays', () => {
    const scores = [100, 50, 25, 10, 5, 10].map((pp, index) =>
      makeScore({ ScoreId: index + 1, MapPP: pp }),
    );

    expect(getPpConcentration(scores, 5)).toBeCloseTo(0.975);
    expect(getPpConcentration(scores, 1)).toBeCloseTo(0.5);
    expect(getPpConcentration([], 5)).toBe(0);
    expect(getPpConcentration([makeScore({ MapPP: 0 })], 5)).toBe(0);
  });
});
