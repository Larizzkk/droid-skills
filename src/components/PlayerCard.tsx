import { useState } from 'react';
import type { DroidProfile } from '../types/osudroid';
import type { SkillAnalysis } from '../lib/skills';
import { getAvatarUrl, getBannerUrl } from '../lib/api';
import { getPlayStyle } from '../lib/playerType';
import {
  formatDate,
  formatDateTime,
  formatDecimal,
  formatNumber,
  formatPercent,
  formatRank,
  formatRegion,
} from '../lib/format';
import { ClockIcon, RefreshIcon, ShareIcon } from './Icons';

export type ProfileSource = 'demo' | 'live' | 'cache';

interface PlayerCardProps {
  profile: DroidProfile;
  analysis: SkillAnalysis;
  source: ProfileSource;
  loadedAt: number;
  capturedAt?: string | null;
  isRefreshing: boolean;
  onRefresh: () => void;
  onShare: () => void;
}

function PlayerAvatar({ profile }: { profile: DroidProfile }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="player-avatar player-avatar--fallback" aria-label={`Avatar of ${profile.Username}`}>
        {profile.Username.trim().charAt(0).toUpperCase() || '?'}
      </div>
    );
  }

  return (
    <img
      className="player-avatar"
      src={getAvatarUrl(profile.UserId)}
      alt={`Avatar of ${profile.Username}`}
      width={256}
      height={256}
      loading="eager"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}

function sourceLabel(
  source: ProfileSource,
  loadedAt: number,
  capturedAt?: string | null,
): { text: string; title: string } {
  if (source === 'demo') {
    return {
      text: `Demo snapshot, ${formatDate(capturedAt)}`,
      title: 'Sample from a public profile. Press Refresh to load live data.',
    };
  }

  const time = formatDateTime(loadedAt);

  if (source === 'cache') {
    return {
      text: `Cached, ${time}`,
      title: 'API response kept locally for 15 minutes to avoid an extra request.',
    };
  }

  return {
    text: `Live API, ${time}`,
    title: 'Fresh response from the public osu!droid API.',
  };
}

function roleLabel(profile: DroidProfile): string | null {
  if (profile.CoreDeveloper) return 'Core Developer';
  if (profile.Developer) return 'Developer';
  if (profile.Contributor) return 'Contributor';
  return null;
}

export function PlayerCard({
  profile,
  analysis,
  source,
  loadedAt,
  capturedAt,
  isRefreshing,
  onRefresh,
  onShare,
}: PlayerCardProps) {
  const [bannerFailed, setBannerFailed] = useState(false);
  const bannerUrl = getBannerUrl(profile.UserId, profile.BannerHash);
  const hasBanner = Boolean(bannerUrl) && !bannerFailed;
  const badge = sourceLabel(source, loadedAt, capturedAt);
  const role = roleLabel(profile);
  const playStyle = getPlayStyle(profile, analysis);

  const stats = [
    {
      label: 'Skill index',
      value: formatNumber(analysis.index),
      suffix: '/ 1000',
      accent: true,
    },
    {
      label: 'Global rank',
      value: formatRank(profile.GlobalRank),
      suffix: null,
      accent: false,
    },
    {
      label: 'Country rank',
      value: formatRank(profile.CountryRank),
      suffix: null,
      accent: false,
    },
    {
      label: 'Overall PP',
      value: formatDecimal(profile.OverallPP),
      suffix: 'pp',
      accent: false,
    },
    {
      label: 'Accuracy',
      value: formatPercent(profile.OverallAccuracy),
      suffix: null,
      accent: false,
    },
    {
      label: 'Plays',
      value: formatNumber(profile.OverallPlaycount),
      suffix: null,
      accent: false,
    },
  ];

  return (
    <article
      className={`player-card reveal${hasBanner ? ' player-card--banner' : ''}`}
      aria-labelledby="player-name"
    >
      {hasBanner && bannerUrl ? (
        <img
          className="player-card__banner"
          src={bannerUrl}
          alt=""
          width={410}
          height={110}
          loading="eager"
          decoding="async"
          onError={() => setBannerFailed(true)}
        />
      ) : null}

      <div className="player-card__content">
        <div className="player-identity">
          <PlayerAvatar profile={profile} />

          <div className="player-meta">
            <div className="player-badges">
              <span className={`source-badge source-badge--${source}`} title={badge.title}>
                <ClockIcon size={14} />
                {badge.text}
              </span>
              {role ? <span className="role-badge">{role}</span> : null}
            </div>

            <h2 id="player-name" className="player-name">
              {profile.Username}
            </h2>

            <p className="player-sub">
              <span>{formatRegion(profile.Region)}</span>
              <span className="player-sub__sep" aria-hidden="true">
                /
              </span>
              <span>ID {profile.UserId}</span>
              {profile.Registered ? (
                <>
                  <span className="player-sub__sep" aria-hidden="true">
                    /
                  </span>
                  <span>Joined {formatDate(profile.Registered)}</span>
                </>
              ) : null}
            </p>
          </div>

          <div className="player-actions">
            <button
              className="btn btn--ghost"
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
            >
              <RefreshIcon size={18} className={isRefreshing ? 'is-spinning' : undefined} />
              {isRefreshing ? 'Refreshing…' : 'Refresh'}
            </button>
            <button className="btn btn--ghost" type="button" onClick={onShare}>
              <ShareIcon size={18} />
              Share
            </button>
          </div>
        </div>

        <dl className="player-stats">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className={`player-stat${stat.accent ? ' player-stat--accent' : ''}`}
            >
              <dt>{stat.label}</dt>
              <dd>
                {stat.value}
                {stat.suffix ? <span>{stat.suffix}</span> : null}
              </dd>
            </div>
          ))}
        </dl>

        <div className="player-style">
          <div className="player-style__head">
            <span className="player-style__label">Play style</span>
            <strong className="player-style__name">{playStyle.style.name}</strong>
          </div>
          <p className="player-style__tagline">{playStyle.style.tagline}</p>
          <ul className="player-style__facts">
            {playStyle.evidence.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
        </div>
      </div>
    </article>
  );
}
