export interface ModEntry {
  acronym: string;
  settings?: {
    rateMultiplier?: number;
    [key: string]: unknown;
  };
}

export interface DroidScore {
  ScoreId: number;
  Filename: string;
  MapHash: string;
  Mods: ModEntry[] | null;
  MapScore: number;
  MapCombo: number;
  MapRank: string;
  MapGeki: number | null;
  MapPerfect: number | null;
  MapKatu: number | null;
  MapGood: number | null;
  MapBad: number | null;
  MapMiss: number | null;
  SliderHeadHit: number | null;
  SliderTickHit: number | null;
  SliderRepeatHit: number | null;
  SliderEndHit: number | null;
  MapAccuracy: number;
  MapPP: number;
  PlayedDate: string;
}

export interface DroidProfile {
  UserId: number;
  Username: string;
  GlobalRank: number | null;
  CountryRank: number | null;
  OverallScore: number;
  OverallPP: number;
  OverallPlaycount: number;
  OverallAccuracy: number;
  Registered: string | null;
  LastLogin: string | null;
  Region: string | null;
  Supporter: number | null;
  CoreDeveloper: number | null;
  Developer: number | null;
  Contributor: number | null;
  BannerHash: string | null;
  Top50Plays: DroidScore[];
  Last50Scores: DroidScore[];
}
