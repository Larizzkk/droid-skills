const LOCALE = 'en-US';

const numberFormatter = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const compactFormatter = new Intl.NumberFormat(LOCALE, {
  notation: 'compact',
  maximumFractionDigits: 1,
});
const decimalFormatter = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const percentFormatter = new Intl.NumberFormat(LOCALE, {
  style: 'percent',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const shortPercentFormatter = new Intl.NumberFormat(LOCALE, {
  style: 'percent',
  maximumFractionDigits: 0,
});
const singlePercentFormatter = new Intl.NumberFormat(LOCALE, {
  style: 'percent',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const dateFormatter = new Intl.DateTimeFormat(LOCALE, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const dateTimeFormatter = new Intl.DateTimeFormat(LOCALE, {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
let regionNames: Intl.DisplayNames | null = null;

function safeNumber(value: number | null | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

export function formatNumber(value: number | null | undefined): string {
  return numberFormatter.format(safeNumber(value));
}

export function formatCompact(value: number | null | undefined): string {
  return compactFormatter.format(safeNumber(value));
}

export function formatDecimal(value: number | null | undefined): string {
  return decimalFormatter.format(safeNumber(value));
}

export function formatPercent(
  value: number | null | undefined,
  digits: 2 | 1 | 0 = 2,
): string {
  const safe = safeNumber(value);
  if (digits === 0) return shortPercentFormatter.format(safe);
  if (digits === 1) return singlePercentFormatter.format(safe);
  return percentFormatter.format(safe);
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return 'Not available';
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : dateFormatter.format(date);
}

export function formatDateTime(value: string | Date | number | null | undefined): string {
  if (value === null || value === undefined) return 'Not available';
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : dateTimeFormatter.format(date);
}

export function formatRank(value: number | null | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return 'Unranked';
  return `#${numberFormatter.format(value)}`;
}

export function formatRegion(region: string | null | undefined): string {
  if (!region) return 'Region not listed';
  const code = region.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return region.toUpperCase();

  try {
    regionNames ??= new Intl.DisplayNames([LOCALE], { type: 'region' });
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
}

export function formatRelativeDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return 'just now';
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  return `${days} d ago`;
}

export function pluralize(count: number, singular: string, plural: string): string {
  return count === 1 ? singular : plural;
}
