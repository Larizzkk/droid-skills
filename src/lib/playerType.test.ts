import { describe, expect, it } from 'vitest';
import type { DroidProfile } from '../types/osudroid';
import { PLAY_STYLE_CATALOGUE, getPlayStyle } from './playerType';
import { analyzeProfile } from './skills';
import { makePlays, makeProfile } from '../test/fixtures';

const NOW = new Date('2026-12-19T12:00:00.000Z');

function read(profile: DroidProfile) {
  return getPlayStyle(profile, analyzeProfile(profile), NOW);
}

describe('PLAY_STYLE_CATALOGUE', () => {
  it('ships at least 30 styles with unique keys and names', () => {
    expect(PLAY_STYLE_CATALOGUE.length).toBeGreaterThanOrEqual(30);

    const keys = PLAY_STYLE_CATALOGUE.map((style) => style.key);
    const names = PLAY_STYLE_CATALOGUE.map((style) => style.name);
    expect(new Set(keys).size).toBe(keys.length);
    expect(new Set(names).size).toBe(names.length);
  });

  it('gives every style a name and a sentence worth showing', () => {
    for (const style of PLAY_STYLE_CATALOGUE) {
      expect(style.name.startsWith('The ')).toBe(true);
      expect(style.tagline.length).toBeGreaterThan(15);
    }
  });

  it('covers an axis style for each of the six skills', () => {
    const keys = new Set(PLAY_STYLE_CATALOGUE.map((style) => style.key));
    for (const key of [
      'speed-demon',
      'aim-ace',
      'stamina-tank',
      'pattern-reader',
      'precision-surgeon',
      'metronome',
    ]) {
      expect(keys.has(key)).toBe(true);
    }
  });
});

describe('getPlayStyle', () => {
  it('calls a profile with no rated plays a blank slate', () => {
    const result = read(
      makeProfile({ GlobalRank: null, CountryRank: null, Top50Plays: [], Last50Scores: [] }),
    );

    expect(result.style.key).toBe('blank-slate');
    expect(result.evidence.length).toBeGreaterThan(0);
  });

  it('spots a brand new account by play count', () => {
    const result = read(
      makeProfile({
        GlobalRank: null,
        CountryRank: null,
        OverallPlaycount: 40,
        Top50Plays: makePlays(5, 100),
      }),
    );

    expect(result.style.key).toBe('fresh-spark');
  });

  it('puts a top 100 player on the leaderboard fixture style', () => {
    const result = read(
      makeProfile({ GlobalRank: 42, CountryRank: 60, Top50Plays: makePlays(10, 150) }),
    );

    expect(result.style.key).toBe('leaderboard-fixture');
  });

  it('reads the mod habit off the top plays', () => {
    const dt = read(
      makeProfile({
        GlobalRank: null,
        CountryRank: null,
        Top50Plays: makePlays(12, 200, { mods: [{ acronym: 'DT' }] }),
      }),
    );
    const noMods = read(
      makeProfile({ GlobalRank: null, CountryRank: null, Top50Plays: makePlays(12, 200) }),
    );
    const hidden = read(
      makeProfile({
        GlobalRank: null,
        CountryRank: null,
        Top50Plays: makePlays(12, 200, { mods: [{ acronym: 'HD' }] }),
      }),
    );
    const hardRock = read(
      makeProfile({
        GlobalRank: null,
        CountryRank: null,
        Top50Plays: makePlays(12, 200, { mods: [{ acronym: 'HR' }] }),
      }),
    );
    const easy = read(
      makeProfile({
        GlobalRank: null,
        CountryRank: null,
        Top50Plays: makePlays(12, 200, { mods: [{ acronym: 'EZ' }] }),
      }),
    );

    expect(dt.style.key).toBe('dt-devotee');
    expect(noMods.style.key).toBe('modless-purist');
    expect(hidden.style.key).toBe('hd-ghost');
    expect(hardRock.style.key).toBe('hr-merchant');
    expect(easy.style.key).toBe('ez-explorer');
  });

  it('calls a balanced profile an all-rounder', () => {
    const profile = makeProfile({
      GlobalRank: null,
      CountryRank: null,
      OverallAccuracy: 0.94,
      Top50Plays: [
        ...makePlays(4, 200, { mods: [{ acronym: 'HD' }], accuracy: 0.94, miss: 1 }),
        ...makePlays(3, 150, { mods: [{ acronym: 'HR' }], accuracy: 0.94, miss: 1 }),
        ...makePlays(3, 120, { accuracy: 0.94, miss: 1 }),
      ],
    });

    expect(read(profile).style.key).toBe('all-rounder');
  });

  it('rewards a near perfect profile with the accuracy machine style', () => {
    const profile = makeProfile({
      GlobalRank: null,
      CountryRank: null,
      OverallAccuracy: 0.99,
      Top50Plays: [
        ...makePlays(4, 200, { mods: [{ acronym: 'HD' }], accuracy: 0.99, miss: 1 }),
        ...makePlays(3, 150, { mods: [{ acronym: 'HR' }], accuracy: 0.99, miss: 1 }),
        ...makePlays(3, 120, { accuracy: 0.99, miss: 1 }),
      ],
    });

    expect(read(profile).style.key).toBe('accuracy-machine');
  });

  it('returns the same style and evidence for the same profile', () => {
    const profile = makeProfile({
      GlobalRank: null,
      CountryRank: null,
      Top50Plays: makePlays(12, 200, { mods: [{ acronym: 'NC' }] }),
    });

    expect(read(profile)).toEqual(read(profile));
  });

  it('lands on a different style for each habit it can read', () => {
    const mixedFour = [
      ...makePlays(1, 200, { mods: [{ acronym: 'HD' }] }),
      ...makePlays(1, 180, { mods: [{ acronym: 'HR' }] }),
      ...makePlays(2, 150),
    ];

    const cases: Array<[string, DroidProfile]> = [
      ['blank-slate', makeProfile({ GlobalRank: null, CountryRank: null, Top50Plays: [] })],
      [
        'fresh-spark',
        makeProfile({
          GlobalRank: null,
          CountryRank: null,
          OverallPlaycount: 40,
          Top50Plays: makePlays(5, 100),
        }),
      ],
      [
        'leaderboard-fixture',
        makeProfile({ GlobalRank: 42, CountryRank: 60, Top50Plays: makePlays(10, 150) }),
      ],
      [
        'dt-devotee',
        makeProfile({
          GlobalRank: null,
          CountryRank: null,
          Top50Plays: makePlays(12, 200, { mods: [{ acronym: 'DT' }] }),
        }),
      ],
      [
        'modless-purist',
        makeProfile({ GlobalRank: null, CountryRank: null, Top50Plays: makePlays(12, 200) }),
      ],
      [
        'flashlight-oracle',
        makeProfile({
          GlobalRank: null,
          CountryRank: null,
          Top50Plays: makePlays(12, 200, { mods: [{ acronym: 'FL' }] }),
        }),
      ],
      [
        'career-grinder',
        makeProfile({
          GlobalRank: null,
          CountryRank: null,
          OverallPlaycount: 60000,
          Top50Plays: mixedFour,
        }),
      ],
      [
        'top-thousand',
        makeProfile({
          GlobalRank: 800,
          CountryRank: null,
          OverallPlaycount: 5000,
          Top50Plays: mixedFour,
        }),
      ],
      [
        'national-ace',
        makeProfile({
          GlobalRank: 2400,
          CountryRank: 2,
          OverallPlaycount: 500,
          Top50Plays: mixedFour,
        }),
      ],
      [
        'accuracy-machine',
        makeProfile({
          GlobalRank: null,
          CountryRank: null,
          OverallAccuracy: 0.99,
          Top50Plays: [
            ...makePlays(4, 200, { mods: [{ acronym: 'HD' }], accuracy: 0.99, miss: 1 }),
            ...makePlays(3, 150, { mods: [{ acronym: 'HR' }], accuracy: 0.99, miss: 1 }),
            ...makePlays(3, 120, { accuracy: 0.99, miss: 1 }),
          ],
        }),
      ],
    ];

    for (const [expected, profile] of cases) {
      expect(read(profile).style.key).toBe(expected);
    }
    expect(new Set(cases.map(([key]) => key)).size).toBe(cases.length);
  });

  it('always points at a style that exists in the catalogue', () => {
    const keys = new Set(PLAY_STYLE_CATALOGUE.map((style) => style.key));
    const profiles: DroidProfile[] = [
      makeProfile({ GlobalRank: null, CountryRank: null, Top50Plays: [] }),
      makeProfile({ GlobalRank: 12, Top50Plays: makePlays(20, 300) }),
      makeProfile({
        GlobalRank: null,
        CountryRank: null,
        Top50Plays: makePlays(25, 260, { mods: [{ acronym: 'HR' }], accuracy: 0.995 }),
      }),
    ];

    for (const profile of profiles) {
      const result = read(profile);
      expect(keys.has(result.style.key)).toBe(true);
      expect(result.evidence.length).toBeGreaterThanOrEqual(2);
    }
  });
});
