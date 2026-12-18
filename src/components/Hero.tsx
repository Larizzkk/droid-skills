import { SearchCard } from './SearchCard';

interface HeroProps {
  query: string;
  onQueryChange: (value: string) => void;
  onSubmit: (query: string) => void;
  isLoading: boolean;
  error: string | null;
}

export function Hero({ query, onQueryChange, onSubmit, isLoading, error }: HeroProps) {
  return (
    <section className="hero" id="top" aria-labelledby="hero-title">
      <div className="hero__rings" aria-hidden="true">
        <span className="hero__ring hero__ring--outer" />
        <span className="hero__ring hero__ring--inner" />
        <span className="hero__beat" />
      </div>

      <div className="container hero__grid">
        <div className="hero__copy">
          <p className="hero__kicker">
            <span className="hero__kicker-mark" aria-hidden="true" />
            osu!droid skill report
          </p>
          <h1 id="hero-title" className="hero__title">
            <span className="hero__line">See what your</span>{' '}
            <span className="hero__line">
              <mark>plays</mark> are made
            </span>{' '}
            <span className="hero__line">of.</span>
          </h1>
          <p className="hero__lead">
            droid-skills reads your public osu!droid profile and turns it into a six-axis skill report.
            See your strongest habits, your weak spots, and the plays behind them.
          </p>
          <ul className="hero__facts" aria-label="Report details">
            <li>
              <strong>6</strong> skill axes
            </li>
            <li>
              <strong>50</strong> top plays
            </li>
            <li>No sign-up</li>
          </ul>
        </div>

        <div className="hero__search" id="search">
          <SearchCard
            query={query}
            onQueryChange={onQueryChange}
            onSubmit={onSubmit}
            isLoading={isLoading}
            error={error}
          />
        </div>
      </div>
    </section>
  );
}
