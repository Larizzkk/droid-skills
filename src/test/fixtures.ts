import type { DroidProfile, DroidScore, ModEntry } from '../types/osudroid';

export function makeScore(overrides: Partial<DroidScore> = {}): DroidScore {
  return {
    ScoreId: 1,
    Filename: 'Artist - Title (Mapper) [Insane]',
    MapHash: 'hash',
    Mods: [],
    MapScore: 1_000_000,
    MapCombo: 500,
    MapRank: 'S',
    MapGeki: 100,
    MapPerfect: 400,
    MapKatu: 10,
    MapGood: 5,
    MapBad: 0,
    MapMiss: 0,
    SliderHeadHit: 100,
    SliderTickHit: 20,
    SliderRepeatHit: 10,
    SliderEndHit: 100,
    MapAccuracy: 0.97,
    MapPP: 100,
    PlayedDate: '2026-12-01T12:00:00.000Z',
    ...overrides,
  };
}

export function makeProfile(overrides: Partial<DroidProfile> = {}): DroidProfile {
  return {
    UserId: 1,
    Username: 'TestPlayer',
    GlobalRank: 100,
    CountryRank: 10,
    OverallScore: 1_000_000,
    OverallPP: 1000,
    OverallPlaycount: 500,
    OverallAccuracy: 0.95,
    Registered: '2020-01-01T00:00:00.000Z',
    LastLogin: '2026-12-01T00:00:00.000Z',
    Region: 'ru',
    Supporter: 0,
    CoreDeveloper: 0,
    Developer: 0,
    Contributor: 0,
    BannerHash: null,
    Top50Plays: [],
    Last50Scores: [],
    ...overrides,
  };
}

export function makePlays(
  count: number,
  pp: number,
  options: {
    accuracy?: number;
    mods?: ModEntry[];
    miss?: number;
    combo?: number;
  } = {},
): DroidScore[] {
  const miss = options.miss ?? 0;
  const hits = 500;

  return Array.from({ length: count }, (_, index) =>
    makeScore({
      ScoreId: index + 1,
      MapPP: pp,
      MapAccuracy: options.accuracy ?? 0.97,
      Mods: options.mods ?? [],
      MapMiss: miss,
      MapPerfect: hits - miss,
      MapCombo: options.combo ?? (miss > 0 ? 120 : hits),
      Filename: `Artist ${index} - Track ${index} (Mapper) [Insane]`,
      PlayedDate: new Date(Date.UTC(2026, 10, 1 + (index % 28), 12)).toISOString(),
    }),
  );
}

export function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response;
}
