import { AlertIcon, RefreshIcon } from './Icons';

export function ReportSkeleton() {
  return (
    <div className="report-skeleton" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading profile…</span>
      <div className="skeleton skeleton--player" aria-hidden="true" />
      <div className="skeleton-skills" aria-hidden="true">
        <div className="skeleton skeleton--radar" />
        <div className="skeleton-lines">
          <div className="skeleton skeleton--line skeleton--line-lg" />
          <div className="skeleton skeleton--line" />
          <div className="skeleton skeleton--line" />
          <div className="skeleton skeleton--line" />
          <div className="skeleton skeleton--line skeleton--line-sm" />
        </div>
      </div>
    </div>
  );
}

interface ReportFallbackProps {
  message: string;
  onRetry: () => void;
  onDemo: () => void;
}

export function ReportFallback({ message, onRetry, onDemo }: ReportFallbackProps) {
  return (
    <section className="panel report-fallback" role="alert" aria-labelledby="fallback-title">
      <span className="report-fallback__icon" aria-hidden="true">
        <AlertIcon size={28} />
      </span>
      <div>
        <h2 id="fallback-title">Could not open that profile</h2>
        <p>{message}</p>
        <p className="report-fallback__hint">
          Try the request again, or open the demo profile to see how the report works.
        </p>
        <div className="report-fallback__actions">
          <button className="btn btn--primary" type="button" onClick={onRetry}>
            <RefreshIcon size={18} />
            Try again
          </button>
          <button className="btn btn--ghost" type="button" onClick={onDemo}>
            Open demo profile
          </button>
        </div>
      </div>
    </section>
  );
}
