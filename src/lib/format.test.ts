import { describe, expect, it } from 'vitest';
import {
  formatDate,
  formatDateTime,
  formatDecimal,
  formatNumber,
  formatPercent,
  formatRank,
  formatRegion,
  formatRelativeDuration,
  pluralize,
} from './format';

const plainSpaces = (value: string) => value.replace(/[\u00A0\u202F]/g, ' ');

describe('number and date formatting', () => {
  it('formats numbers, decimals and percentages in the English locale', () => {
    expect(plainSpaces(formatNumber(1234567))).toBe('1,234,567');
    expect(plainSpaces(formatDecimal(18770.44))).toBe('18,770.4');
    expect(plainSpaces(formatPercent(0.9675))).toBe('96.75%');
    expect(plainSpaces(formatPercent(0.9675, 0))).toBe('97%');
    expect(plainSpaces(formatPercent(0.0426, 1))).toBe('4.3%');
    expect(formatNumber(undefined)).toBe('0');
    expect(formatNumber(Number.NaN)).toBe('0');
  });

  it('formats ranks and returns a label for missing or zero ranks', () => {
    expect(plainSpaces(formatRank(1234))).toBe('#1,234');
    expect(formatRank(0)).toBe('Unranked');
    expect(formatRank(null)).toBe('Unranked');
    expect(formatRank(Number.NaN)).toBe('Unranked');
  });

  it('formats dates and guards invalid values', () => {
    const localDate = new Date(2026, 11, 18, 15, 5);
    expect(formatDate(localDate)).toMatch(/Dec 18, 2026/);
    expect(formatDateTime(localDate)).toMatch(/Dec 18, 15:05/);
    expect(formatDate('not-a-date')).toBe('—');
    expect(formatDate(null)).toBe('Not available');
    expect(formatDateTime(undefined)).toBe('Not available');
  });

  it('formats relative durations for toast-like labels', () => {
    expect(formatRelativeDuration(10_000)).toBe('just now');
    expect(formatRelativeDuration(5 * 60_000)).toBe('5 min ago');
    expect(formatRelativeDuration(3 * 3_600_000)).toBe('3 hr ago');
    expect(formatRelativeDuration(2 * 86_400_000)).toBe('2 d ago');
  });
});

describe('region and pluralization', () => {
  it('shows an English region name when possible and falls back safely', () => {
    expect(formatRegion('ru')).toBe('Russia');
    expect(formatRegion('GLOBAL')).toBe('GLOBAL');
    expect(formatRegion(null)).toBe('Region not listed');
    expect(formatRegion('')).toBe('Region not listed');
  });

  it('picks singular and plural English nouns', () => {
    expect(pluralize(1, 'play', 'plays')).toBe('play');
    expect(pluralize(2, 'play', 'plays')).toBe('plays');
    expect(pluralize(5, 'play', 'plays')).toBe('plays');
    expect(pluralize(0, 'play', 'plays')).toBe('plays');
  });
});
