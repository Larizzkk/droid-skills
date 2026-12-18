import { describe, expect, it, vi } from 'vitest';
import { makeProfile, jsonResponse } from '../test/fixtures';
import {
  CACHE_TTL_MS,
  ProfileApiError,
  buildProfileUrl,
  clearProfileCache,
  fetchProfile,
  getAvatarUrl,
  getBannerUrl,
  normalizeProfile,
  parseProfileQuery,
  readCachedProfile,
  writeCachedProfile,
} from './api';

describe('parseProfileQuery', () => {
  it('accepts usernames and trims whitespace and leading @', () => {
    expect(parseProfileQuery('  @Rian8337  ')).toEqual({
      ok: true,
      query: 'Rian8337',
      kind: 'username',
    });
    expect(parseProfileQuery('Player One')).toMatchObject({ ok: true, kind: 'username' });
    expect(parseProfileQuery('Mötley_1.0')).toMatchObject({ ok: true, kind: 'username' });
  });

  it('detects numeric IDs and normalizes leading zeros', () => {
    expect(parseProfileQuery('0177955')).toEqual({ ok: true, query: '177955', kind: 'uid' });
    expect(parseProfileQuery('0')).toMatchObject({ ok: false });
  });

  it('rejects empty, too long, unsafe and invalid-character queries', () => {
    expect(parseProfileQuery('   ')).toMatchObject({
      ok: false,
      message: 'Enter a username or player ID.',
    });
    expect(parseProfileQuery('a'.repeat(65))).toMatchObject({ ok: false });
    expect(parseProfileQuery('999999999999999999999999')).toMatchObject({ ok: false });
    expect(parseProfileQuery('../profile-uid/1')).toMatchObject({ ok: false });
    expect(parseProfileQuery('name<script>')).toMatchObject({ ok: false });
    expect(parseProfileQuery('name😀')).toMatchObject({ ok: false });
  });
});

describe('profile URLs', () => {
  it('builds encoded username and ID endpoints', () => {
    expect(buildProfileUrl('177955')).toBe(
      'https://new.osudroid.moe/api2/frontend/profile-uid/177955',
    );
    expect(buildProfileUrl('Player One')).toBe(
      'https://new.osudroid.moe/api2/frontend/profile-username/Player%20One',
    );
    expect(() => buildProfileUrl('../bad')).toThrow(ProfileApiError);
  });

  it('builds avatar and banner URLs, and skips a missing banner', () => {
    expect(getAvatarUrl(51076)).toBe(
      'https://new.osudroid.moe/api2/frontend/avatar/userid/51076?size=256',
    );
    expect(getAvatarUrl(51076, 'v1')).toContain('size=256&v=v1');
    expect(getBannerUrl(51076, null)).toBeNull();
    expect(getBannerUrl(51076, 'abc')).toBe(
      'https://new.osudroid.moe/api2/frontend/banner/userid/51076?v=abc',
    );
  });
});

describe('normalizeProfile', () => {
  it('fills missing fields and keeps only valid score objects', () => {
    const profile = normalizeProfile({
      UserId: 7,
      Username: 'Seven',
      Top50Plays: [
        { ScoreId: 1, Filename: 'A - B (M) [D]', MapPP: 10, MapAccuracy: 0.95 },
        { ScoreId: 'bad' },
        null,
      ],
      Last50Scores: 'nope',
      OverallPP: '999',
    });

    expect(profile).toMatchObject({
      UserId: 7,
      Username: 'Seven',
      OverallPP: 0,
      GlobalRank: null,
      BannerHash: null,
      Last50Scores: [],
    });
    expect(profile.Top50Plays).toHaveLength(1);
  });

  it('rejects malformed payloads', () => {
    expect(() => normalizeProfile(null)).toThrow(ProfileApiError);
    expect(() => normalizeProfile({ Username: 'NoId' })).toThrow(ProfileApiError);
    expect(() => normalizeProfile({ UserId: 1, Username: '   ' })).toThrow(ProfileApiError);
  });
});

describe('fetchProfile', () => {
  it('requests the right URL, asks for JSON and normalizes the response', async () => {
    const payload = makeProfile({ UserId: 51076, Username: 'Rian8337' });
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(payload));

    const result = await fetchProfile('Rian8337', undefined, fetchMock as unknown as typeof fetch);

    expect(result.Username).toBe('Rian8337');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://new.osudroid.moe/api2/frontend/profile-username/Rian8337');
    expect(init.method).toBe('GET');
    expect(init.headers).toEqual({ Accept: 'application/json' });
  });

  it('maps HTTP errors to readable kinds and messages', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ error: 'User not found' }, 404))
      .mockResolvedValueOnce(jsonResponse({ error: 'rate' }, 429))
      .mockResolvedValueOnce(jsonResponse({ error: 'down' }, 503))
      .mockResolvedValueOnce(jsonResponse({ error: 'weird' }, 400));

    await expect(
      fetchProfile('ghost', undefined, fetchMock as unknown as typeof fetch),
    ).rejects.toMatchObject({
      kind: 'not-found',
      status: 404,
      message: expect.stringContaining('not found'),
    });
    await expect(
      fetchProfile('ghost', undefined, fetchMock as unknown as typeof fetch),
    ).rejects.toMatchObject({ kind: 'rate-limit', status: 429 });
    await expect(
      fetchProfile('ghost', undefined, fetchMock as unknown as typeof fetch),
    ).rejects.toMatchObject({ kind: 'server', status: 503 });
    await expect(
      fetchProfile('ghost', undefined, fetchMock as unknown as typeof fetch),
    ).rejects.toMatchObject({ kind: 'server', status: 400 });
  });

  it('reports network failures and aborts with separate kinds', async () => {
    const networkFetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(
      fetchProfile('ghost', undefined, networkFetch as unknown as typeof fetch),
    ).rejects.toMatchObject({ kind: 'network' });

    const abortFetch = vi.fn().mockRejectedValue(new DOMException('Aborted', 'AbortError'));
    await expect(
      fetchProfile('ghost', undefined, abortFetch as unknown as typeof fetch),
    ).rejects.toMatchObject({ kind: 'aborted' });
  });

  it('rejects broken JSON and invalid payloads without leaking parse errors', async () => {
    const brokenJson = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError('Unexpected token');
      },
    });
    await expect(
      fetchProfile('ghost', undefined, brokenJson as unknown as typeof fetch),
    ).rejects.toMatchObject({ kind: 'invalid' });

    const emptyPayload = vi.fn().mockResolvedValue(jsonResponse({}));
    await expect(
      fetchProfile('ghost', undefined, emptyPayload as unknown as typeof fetch),
    ).rejects.toMatchObject({ kind: 'invalid' });
  });
});

describe('profile cache', () => {
  it('stores, reads and expires profiles after the TTL', () => {
    const profile = makeProfile({ UserId: 42, Username: 'CacheMe' });
    writeCachedProfile('CacheMe', profile, 1_000_000);

    const hit = readCachedProfile('  CacheMe '.trim(), 1_000_000 + 5000);
    expect(hit?.profile.Username).toBe('CacheMe');
    expect(hit?.savedAt).toBe(1_000_000);

    expect(readCachedProfile('CacheMe', 1_000_000 + CACHE_TTL_MS + 1)).toBeNull();
    expect(window.localStorage.length).toBe(0);
  });

  it('ignores corrupt entries and entries from the future', () => {
    window.localStorage.setItem('droid-skills:profile:broken', '{not json');
    expect(readCachedProfile('broken')).toBeNull();

    writeCachedProfile('future', makeProfile({ Username: 'Future' }), 2_000_000);
    expect(readCachedProfile('future', 1_000_000)).toBeNull();
  });

  it('clears only droid-skills cache keys', () => {
    window.localStorage.setItem('other-app', 'keep');
    writeCachedProfile('one', makeProfile({ UserId: 1 }), 1000);
    writeCachedProfile('two', makeProfile({ UserId: 2 }), 1000);

    clearProfileCache();

    expect(window.localStorage.getItem('other-app')).toBe('keep');
    expect(window.localStorage.length).toBe(1);
  });
});
