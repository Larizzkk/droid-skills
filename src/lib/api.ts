import type { DroidProfile, DroidScore } from '../types/osudroid';

export const API_BASE = 'https://new.osudroid.moe/api2/frontend';
export const CACHE_TTL_MS = 15 * 60 * 1000;
export const MAX_QUERY_LENGTH = 64;

export type ApiErrorKind =
  | 'not-found'
  | 'rate-limit'
  | 'server'
  | 'network'
  | 'invalid'
  | 'aborted';

export class ProfileApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status?: number;

  constructor(kind: ApiErrorKind, message: string, status?: number) {
    super(message);
    this.name = 'ProfileApiError';
    this.kind = kind;
    this.status = status;
  }
}

export type ProfileQueryResult =
  | { ok: true; query: string; kind: 'uid' | 'username' }
  | { ok: false; message: string };

export function parseProfileQuery(raw: string): ProfileQueryResult {
  const query = raw.trim().replace(/^@+/, '').trim();

  if (!query) {
    return { ok: false, message: 'Enter a username or player ID.' };
  }

  if (query.length > MAX_QUERY_LENGTH) {
    return {
      ok: false,
      message: `That query is too long. Use at most ${MAX_QUERY_LENGTH} characters.`,
    };
  }

  if (/^\d+$/.test(query)) {
    if (Number(query) < 1 || !Number.isSafeInteger(Number(query))) {
      return { ok: false, message: 'Player ID must be a positive whole number.' };
    }
    return { ok: true, query: String(Number(query)), kind: 'uid' };
  }

  if (!/^[\p{L}\p{N}_.\- ]+$/u.test(query)) {
    return {
      ok: false,
      message: 'Usernames can use letters, numbers, spaces, dots, hyphens, and underscores.',
    };
  }

  return { ok: true, query, kind: 'username' };
}

export function buildProfileUrl(query: string): string {
  const parsed = parseProfileQuery(query);

  if (!parsed.ok) {
    throw new ProfileApiError('invalid', parsed.message);
  }

  const endpoint = parsed.kind === 'uid' ? 'profile-uid' : 'profile-username';
  return `${API_BASE}/${endpoint}/${encodeURIComponent(parsed.query)}`;
}

export function getAvatarUrl(userId: number, version?: string | null): string {
  const query = new URLSearchParams({ size: '256' });
  if (version) query.set('v', version);
  return `${API_BASE}/avatar/userid/${encodeURIComponent(String(userId))}?${query.toString()}`;
}

export function getBannerUrl(userId: number, version?: string | null): string | null {
  if (!version) return null;
  return `${API_BASE}/banner/userid/${encodeURIComponent(String(userId))}?v=${encodeURIComponent(version)}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isScore(value: unknown): value is DroidScore {
  if (!isRecord(value)) return false;
  return (
    typeof value.ScoreId === 'number' &&
    typeof value.Filename === 'string' &&
    typeof value.MapPP === 'number' &&
    typeof value.MapAccuracy === 'number'
  );
}

export function normalizeProfile(raw: unknown): DroidProfile {
  if (!isRecord(raw)) {
    throw new ProfileApiError('invalid', 'The API returned an unexpected profile format.');
  }

  const username = raw.Username;
  const userId = raw.UserId;

  if (
    typeof username !== 'string' ||
    username.trim().length === 0 ||
    typeof userId !== 'number' ||
    !Number.isFinite(userId)
  ) {
    throw new ProfileApiError('invalid', 'The API response is missing the player name or ID.');
  }

  const numberOrNull = (value: unknown): number | null =>
    typeof value === 'number' && Number.isFinite(value) ? value : null;
  const numberOrZero = (value: unknown): number =>
    typeof value === 'number' && Number.isFinite(value) ? value : 0;
  const stringOrNull = (value: unknown): string | null =>
    typeof value === 'string' && value.length > 0 ? value : null;

  return {
    UserId: userId,
    Username: username,
    GlobalRank: numberOrNull(raw.GlobalRank),
    CountryRank: numberOrNull(raw.CountryRank),
    OverallScore: numberOrZero(raw.OverallScore),
    OverallPP: numberOrZero(raw.OverallPP),
    OverallPlaycount: numberOrZero(raw.OverallPlaycount),
    OverallAccuracy: numberOrZero(raw.OverallAccuracy),
    Registered: stringOrNull(raw.Registered),
    LastLogin: stringOrNull(raw.LastLogin),
    Region: stringOrNull(raw.Region),
    Supporter: numberOrNull(raw.Supporter),
    CoreDeveloper: numberOrNull(raw.CoreDeveloper),
    Developer: numberOrNull(raw.Developer),
    Contributor: numberOrNull(raw.Contributor),
    BannerHash: stringOrNull(raw.BannerHash),
    Top50Plays: Array.isArray(raw.Top50Plays) ? raw.Top50Plays.filter(isScore) : [],
    Last50Scores: Array.isArray(raw.Last50Scores) ? raw.Last50Scores.filter(isScore) : [],
  };
}

function messageForStatus(status: number): string {
  if (status === 404) return 'Player not found. Check the username or ID and try again.';
  if (status === 429) return 'Too many requests. Wait a minute and try again.';
  if (status >= 500) return 'The osu!droid server is temporarily unavailable. Try again shortly.';
  return 'Could not load the profile. Try again.';
}

export async function fetchProfile(
  query: string,
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<DroidProfile> {
  const url = buildProfileUrl(query);
  let response: Response;

  try {
    response = await fetchImpl(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ProfileApiError('aborted', 'Request cancelled.');
    }
    if (signal?.aborted) {
      throw new ProfileApiError('aborted', 'Request cancelled.');
    }
    throw new ProfileApiError(
      'network',
      'Cannot reach the osu!droid API. Check your connection and try again.',
    );
  }

  if (!response.ok) {
    const kind: ApiErrorKind =
      response.status === 404 ? 'not-found' : response.status === 429 ? 'rate-limit' : 'server';
    throw new ProfileApiError(kind, messageForStatus(response.status), response.status);
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ProfileApiError('invalid', 'The API returned damaged data. Try again.');
  }

  return normalizeProfile(body);
}

interface CachedProfile {
  savedAt: number;
  profile: DroidProfile;
}

// The prefix doubles as the namespace so a shared localStorage never collides
// with other tabs or tools writing their own keys.
const CACHE_PREFIX = 'droid-skills:profile:';

function getStorage(storage?: Storage): Storage | null {
  if (storage) return storage;
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function readCachedProfile(
  query: string,
  now: number = Date.now(),
  storage?: Storage,
): { profile: DroidProfile; savedAt: number } | null {
  const store = getStorage(storage);
  if (!store) return null;

  try {
    const raw = store.getItem(CACHE_PREFIX + query.trim().toLowerCase());
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedProfile>;
    if (
      typeof parsed.savedAt !== 'number' ||
      now - parsed.savedAt > CACHE_TTL_MS ||
      parsed.savedAt > now + 60_000
    ) {
      store.removeItem(CACHE_PREFIX + query.trim().toLowerCase());
      return null;
    }
    return { profile: normalizeProfile(parsed.profile), savedAt: parsed.savedAt };
  } catch {
    return null;
  }
}

export function writeCachedProfile(
  query: string,
  profile: DroidProfile,
  now: number = Date.now(),
  storage?: Storage,
): void {
  const store = getStorage(storage);
  if (!store) return;

  try {
    store.setItem(
      CACHE_PREFIX + query.trim().toLowerCase(),
      JSON.stringify({ savedAt: now, profile } satisfies CachedProfile),
    );
  } catch {
    return;
  }
}

export function clearProfileCache(storage?: Storage): void {
  const store = getStorage(storage);
  if (!store) return;

  try {
    const keys: string[] = [];
    for (let index = 0; index < store.length; index += 1) {
      const key = store.key(index);
      if (key?.startsWith(CACHE_PREFIX)) keys.push(key);
    }
    keys.forEach((key) => store.removeItem(key));
  } catch {
    return;
  }
}
