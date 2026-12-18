import type { DroidScore, ModEntry } from '../types/osudroid';

export interface ModSummary {
  acronyms: string[];
  chips: string[];
  rate: number;
  hasSpeed: boolean;
  hasSlow: boolean;
  hasHidden: boolean;
  hasHardRock: boolean;
  hasEasy: boolean;
  hasFlashlight: boolean;
}

const SPEED_ACRONYMS = new Set(['DT', 'NC']);
const SLOW_ACRONYMS = new Set(['HT', 'DC']);

export function normalizeMods(mods: unknown): ModEntry[] {
  if (!Array.isArray(mods)) return [];

  return mods.flatMap((entry) => {
    if (!entry || typeof entry !== 'object') return [];
    const candidate = entry as { acronym?: unknown; settings?: unknown };
    if (typeof candidate.acronym !== 'string' || candidate.acronym.length === 0) return [];

    const settings =
      candidate.settings && typeof candidate.settings === 'object'
        ? (candidate.settings as ModEntry['settings'])
        : undefined;

    return [{ acronym: candidate.acronym.trim().toUpperCase(), settings }];
  });
}

function readRate(entry: ModEntry): number | null {
  const value = entry.settings?.rateMultiplier;
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

function formatRate(value: number): string {
  return `×${Number(value.toFixed(2))}`;
}

export function getModSummary(score: Pick<DroidScore, 'Mods'> | null | undefined): ModSummary {
  const mods = normalizeMods(score?.Mods);
  const acronyms = mods.map((mod) => mod.acronym);
  const acronymSet = new Set(acronyms);

  const customClock = mods.find((mod) => mod.acronym === 'CS' && readRate(mod) !== null);
  let rate = 1;

  if (customClock) {
    rate = readRate(customClock) ?? 1;
  } else if (acronyms.some((name) => SPEED_ACRONYMS.has(name))) {
    rate = 1.5;
  } else if (acronyms.some((name) => SLOW_ACRONYMS.has(name))) {
    rate = 0.75;
  }

  const hasSpeed = rate > 1.001 || acronyms.some((name) => SPEED_ACRONYMS.has(name));
  const hasSlow = rate < 0.999 || acronyms.some((name) => SLOW_ACRONYMS.has(name));
  const hasEasy = acronymSet.has('EZ');
  const hasHidden = acronymSet.has('HD');
  const hasHardRock = acronymSet.has('HR');
  const hasFlashlight = acronymSet.has('FL');

  const speedRelated = new Set(['CS', 'DT', 'NC', 'HT', 'DC']);
  const firstSpeedIndex = mods.findIndex((mod) => speedRelated.has(mod.acronym));
  let speedChip: string | null = null;

  if (customClock) {
    speedChip = `CS ${formatRate(rate)}`;
  } else {
    const firstSpeed = acronyms.find((name) => SPEED_ACRONYMS.has(name));
    const firstSlow = acronyms.find((name) => SLOW_ACRONYMS.has(name));
    if (firstSpeed) speedChip = `${firstSpeed} ${formatRate(rate)}`;
    else if (firstSlow) speedChip = `${firstSlow} ${formatRate(rate)}`;
  }

  const chips: string[] = [];

  mods.forEach((mod, index) => {
    if (speedRelated.has(mod.acronym)) {
      if (index === firstSpeedIndex && speedChip) chips.push(speedChip);
      return;
    }
    if (!chips.includes(mod.acronym)) chips.push(mod.acronym);
  });

  return {
    acronyms,
    chips,
    rate,
    hasSpeed,
    hasSlow,
    hasHidden,
    hasHardRock,
    hasEasy,
    hasFlashlight,
  };
}

export type ModFamily = 'speed' | 'reading' | 'difficulty' | 'easy' | 'other' | 'none';

export function getModFamily(mod: ModEntry): ModFamily {
  const name = mod.acronym.toUpperCase();
  if (name === 'CS' || name === 'DT' || name === 'NC' || name === 'HT' || name === 'DC') {
    return 'speed';
  }
  if (name === 'HD' || name === 'FL' || name === 'FI' || name === 'TP') return 'reading';
  if (name === 'HR' || name === 'PF' || name === 'SD') return 'difficulty';
  if (name === 'EZ' || name === 'NF' || name === 'AT') return 'easy';
  if (name === 'PR' || name === 'RV6') return 'other';
  return 'other';
}

export function getChipFamily(chip: string): ModFamily {
  const name = chip.trim().split(/\s+/)[0]?.toUpperCase() ?? '';
  return getModFamily({ acronym: name });
}
