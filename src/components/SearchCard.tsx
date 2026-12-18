import { useId } from 'react';
import type { FormEvent } from 'react';
import { AlertIcon, ArrowRightIcon, SearchIcon } from './Icons';

const SAMPLE_PLAYERS = ['floemiauwu', 'Rian8337', 'Talentless'] as const;

interface SearchCardProps {
  query: string;
  onQueryChange: (value: string) => void;
  onSubmit: (query: string) => void;
  isLoading: boolean;
  error: string | null;
}

export function SearchCard({
  query,
  onQueryChange,
  onSubmit,
  isLoading,
  error,
}: SearchCardProps) {
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit(query);
  };

  return (
    <form className="search-card" onSubmit={handleSubmit} noValidate aria-busy={isLoading}>
      <div className="search-card__top">
        <span className="search-card__status">
          <span className="live-dot" aria-hidden="true" />
          Public profile
        </span>
        <span className="search-card__api">API 2.3</span>
      </div>

      <label className="search-card__label" htmlFor={inputId}>
        osu!droid username or ID
      </label>

      <div className="search-box">
        <div className={`search-input${error ? ' is-invalid' : ''}`}>
          <SearchIcon size={20} className="search-input__icon" />
          <input
            id={inputId}
            name="player"
            type="text"
            inputMode="text"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={64}
            placeholder="Username or ID"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${errorId} ${hintId}` : hintId}
          />
        </div>
        <button className="btn btn--primary search-submit" type="submit" disabled={isLoading}>
          {isLoading ? (
            <>
              <span className="spinner" aria-hidden="true" />
              Reading…
            </>
          ) : (
            <>
              Analyze
              <ArrowRightIcon size={18} />
            </>
          )}
        </button>
      </div>

      {error ? (
        <p className="form-error" id={errorId} role="alert">
          <AlertIcon size={17} />
          <span>{error}</span>
        </p>
      ) : null}

      <p className="search-card__hint" id={hintId}>
        Use your in-game name or numeric ID. No account needed.
      </p>

      <div className="search-card__samples">
        <span>Try:</span>
        <div className="sample-list">
          {SAMPLE_PLAYERS.map((name) => (
            <button
              key={name}
              className="sample-chip"
              type="button"
              onClick={() => onSubmit(name)}
              disabled={isLoading}
            >
              {name}
            </button>
          ))}
        </div>
      </div>

      <p className="search-card__note">
        Scores are estimated from public profile data, not an official rating.
      </p>
    </form>
  );
}
