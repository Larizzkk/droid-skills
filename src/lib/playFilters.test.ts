import { describe, expect, it } from 'vitest';
import { buildRows, collectPlays, listLabel } from './playFilters';
import { makeProfile, makeScore } from '../test/fixtures';

const PLAYS = [
  makeScore({ ScoreId: 1, MapPP: 300, MapAccuracy: 0.95, MapCombo: 400, Mods: [{ acronym: 'HD' }] }),
  makeScore({
    ScoreId: 2,
    MapPP: 200,
    MapAccuracy: 0.99,
    MapCombo: 500,
    Mods: [{ acronym: 'NC' }],
    PlayedDate: '2026-12-05T00:00:00.000Z',
  }),
  makeScore({
    ScoreId: 3,
    MapPP: 400,
    MapAccuracy: 0.97,
    MapCombo: 350,
    Mods: null,
    PlayedDate: '2026-12-01T00:00:00.000Z',
  }),
];

describe('buildRows', () => {
  it('sorts by PP by default and numbers the rows by that order', () => {
    const rows = buildRows(PLAYS, 'pp', 'all');

    expect(rows.map((row) => row.play.ScoreId)).toEqual([3, 1, 2]);
    expect(rows.map((row) => row.index)).toEqual([0, 1, 2]);
  });

  it('sorts by accuracy, combo and date when asked', () => {
    expect(buildRows(PLAYS, 'accuracy', 'all').map((row) => row.play.ScoreId)).toEqual([2, 3, 1]);
    expect(buildRows(PLAYS, 'combo', 'all').map((row) => row.play.ScoreId)).toEqual([2, 1, 3]);
    // Score 1 was set at noon, score 3 at midnight on the same day.
    expect(buildRows(PLAYS, 'date', 'all').map((row) => row.play.ScoreId)).toEqual([2, 1, 3]);
  });

  it('filters by mod family, including the no-mods bucket', () => {
    expect(buildRows(PLAYS, 'pp', 'speed').map((row) => row.play.ScoreId)).toEqual([2]);
    expect(buildRows(PLAYS, 'pp', 'reading').map((row) => row.play.ScoreId)).toEqual([1]);
    expect(buildRows(PLAYS, 'pp', 'none').map((row) => row.play.ScoreId)).toEqual([3]);
    expect(buildRows(PLAYS, 'pp', 'all')).toHaveLength(3);
  });

  it('returns nothing when the filter removes every play', () => {
    const easyOnly = [makeScore({ ScoreId: 9, Mods: [{ acronym: 'EZ' }] })];

    expect(buildRows(easyOnly, 'pp', 'speed')).toEqual([]);
  });
});

describe('listLabel', () => {
  it('keeps the plain label while the view is untouched', () => {
    expect(listLabel('pp', 'all')).toBe('Top 50 plays by PP');
  });

  it('names the sort and the mod family once they change', () => {
    expect(listLabel('accuracy', 'all')).toBe('Top 50 plays, accuracy');
    expect(listLabel('pp', 'easy')).toBe('Top 50 plays, pp with easy mods');
    expect(listLabel('date', 'none')).toBe('Top 50 plays, date with no mods');
  });

  it('switches the headline when the list reads every score', () => {
    expect(listLabel('pp', 'all', 'all')).toBe('All scores by PP');
    expect(listLabel('date', 'reading', 'all')).toBe('All scores, date with reading mods');
  });
});

describe('collectPlays', () => {
  const profile = makeProfile({
    Top50Plays: [makeScore({ ScoreId: 1 }), makeScore({ ScoreId: 2 })],
    Last50Scores: [makeScore({ ScoreId: 2 }), makeScore({ ScoreId: 3 })],
  });

  it('returns only the ranked window for the top source', () => {
    expect(collectPlays(profile, 'top').map((score) => score.ScoreId)).toEqual([1, 2]);
  });

  it('unions both windows and keeps a shared score once', () => {
    expect(collectPlays(profile, 'all').map((score) => score.ScoreId)).toEqual([1, 2, 3]);
  });

  it('reads an empty profile without throwing', () => {
    const empty = makeProfile({ Top50Plays: [], Last50Scores: [] });

    expect(collectPlays(empty, 'top')).toEqual([]);
    expect(collectPlays(empty, 'all')).toEqual([]);
  });
});
