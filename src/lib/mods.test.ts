import { describe, expect, it } from 'vitest';
import { getChipFamily, getModFamily, getModSummary, normalizeMods } from './mods';

describe('normalizeMods', () => {
  it('keeps valid mods and drops junk entries', () => {
    const mods = normalizeMods([
      { acronym: 'hd' },
      null,
      { acronym: '' },
      { acronym: 'CS', settings: { rateMultiplier: 1.3 } },
    ]);

    expect(mods).toEqual([{ acronym: 'HD', settings: undefined }, { acronym: 'CS', settings: { rateMultiplier: 1.3 } }]);
  });

  it('returns an empty array for null, undefined and non-arrays', () => {
    expect(normalizeMods(null)).toEqual([]);
    expect(normalizeMods(undefined)).toEqual([]);
    expect(normalizeMods({ acronym: 'HD' })).toEqual([]);
  });
});

describe('getModSummary', () => {
  it('uses the CS clock as the effective rate even when NC is also present', () => {
    const summary = getModSummary({
      Mods: [
        { acronym: 'HD' },
        { acronym: 'NC' },
        { acronym: 'CS', settings: { rateMultiplier: 1.3 } },
        { acronym: 'EZ' },
      ],
    });

    expect(summary.rate).toBe(1.3);
    expect(summary.hasSpeed).toBe(true);
    expect(summary.hasSlow).toBe(false);
    expect(summary.hasHidden).toBe(true);
    expect(summary.hasEasy).toBe(true);
    expect(summary.chips).toEqual(['HD', 'CS ×1.3', 'EZ']);
  });

  it('uses standard 1.5 rate for DT and NC, and 0.75 for HT', () => {
    expect(getModSummary({ Mods: [{ acronym: 'DT' }] }).chips).toEqual(['DT ×1.5']);
    expect(getModSummary({ Mods: [{ acronym: 'NC' }] }).rate).toBe(1.5);
    expect(getModSummary({ Mods: [{ acronym: 'HT' }] }).chips).toEqual(['HT ×0.75']);
    expect(getModSummary({ Mods: [{ acronym: 'HT' }] }).hasSlow).toBe(true);
  });

  it('does not add a speed chip for NM or EZ', () => {
    expect(getModSummary({ Mods: [] })).toMatchObject({
      rate: 1,
      chips: [],
      hasSpeed: false,
      hasSlow: false,
    });
    expect(getModSummary({ Mods: [{ acronym: 'EZ' }] }).chips).toEqual(['EZ']);
  });

  it('ignores duplicate mods in chips and handles missing Mods', () => {
    const summary = getModSummary({ Mods: [{ acronym: 'HD' }, { acronym: 'HD' }, { acronym: 'HR' }] });
    expect(summary.chips).toEqual(['HD', 'HR']);
    expect(summary.hasHardRock).toBe(true);
    expect(getModSummary(null).chips).toEqual([]);
  });
});

describe('mod families', () => {
  it('classifies speed, reading, difficulty, easy and other mods', () => {
    expect(getModFamily({ acronym: 'CS' })).toBe('speed');
    expect(getModFamily({ acronym: 'HD' })).toBe('reading');
    expect(getModFamily({ acronym: 'HR' })).toBe('difficulty');
    expect(getModFamily({ acronym: 'EZ' })).toBe('easy');
    expect(getModFamily({ acronym: 'PR' })).toBe('other');
    expect(getChipFamily('CS ×1.3')).toBe('speed');
    expect(getChipFamily('HD')).toBe('reading');
  });
});
