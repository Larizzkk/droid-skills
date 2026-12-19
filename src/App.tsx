import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DroidProfile } from './types/osudroid';
import { DEMO_CAPTURED_AT, DEMO_PROFILE } from './data/demo';
import {
  ProfileApiError,
  fetchProfile,
  parseProfileQuery,
  readCachedProfile,
  writeCachedProfile,
} from './lib/api';
import { analyzeProfile } from './lib/skills';
import { SiteHeader } from './components/SiteHeader';
import { Hero } from './components/Hero';
import { PlayerCard, type ProfileSource } from './components/PlayerCard';
import { SkillsSection } from './components/SkillsSection';
import { FormSection } from './components/FormSection';
import { InsightsSection } from './components/InsightsSection';
import { PlaysSection } from './components/PlaysSection';
import { MethodSection } from './components/MethodSection';
import { SiteFooter } from './components/SiteFooter';
import { ReportFallback, ReportSkeleton } from './components/ReportStates';

interface ReportState {
  profile: DroidProfile;
  source: ProfileSource;
  loadedAt: number;
  capturedAt: string | null;
  query: string;
}

interface SearchOptions {
  force?: boolean;
  scroll?: boolean;
}

function createDemoReport(): ReportState {
  return {
    profile: DEMO_PROFILE,
    source: 'demo',
    loadedAt: Date.now(),
    capturedAt: DEMO_CAPTURED_AT,
    query: DEMO_PROFILE.Username,
  };
}

function readInitialQuery(): string | null {
  if (typeof window === 'undefined') return null;
  const value = new URLSearchParams(window.location.search).get('player');
  return value && value.trim() ? value : null;
}

function setPlayerParam(query: string | null): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (query) url.searchParams.set('player', query);
  else url.searchParams.delete('player');
  window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function scheduleScroll(element: HTMLElement | null): void {
  if (!element || typeof element.scrollIntoView !== 'function') return;
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      element.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'start',
      });
    });
  });
}

function copyWithFallback(text: string): boolean {
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '0';
    area.style.left = '0';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const copied = typeof document.execCommand === 'function' ? document.execCommand('copy') : false;
    area.remove();
    return copied;
  } catch {
    return false;
  }
}

export default function App() {
  const initialQuery = useMemo(() => readInitialQuery(), []);
  const [report, setReport] = useState<ReportState | null>(() =>
    initialQuery ? null : createDemoReport(),
  );
  const [queryInput, setQueryInput] = useState(initialQuery ?? DEMO_PROFILE.Username);
  const [isLoading, setIsLoading] = useState(Boolean(initialQuery));
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const reportRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const toastTimer = useRef<number | null>(null);
  const lastRequest = useRef<{ query: string } | null>(null);

  const showToast = useCallback((message: string) => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = window.setTimeout(() => {
      setToast(null);
      toastTimer.current = null;
    }, 2800);
  }, []);

  const runSearch = useCallback(async (rawQuery: string, options: SearchOptions = {}) => {
    const { force = false, scroll = true } = options;
    const parsed = parseProfileQuery(rawQuery);

    if (!parsed.ok) {
      abortRef.current?.abort();
      abortRef.current = null;
      setIsLoading(false);
      setError(parsed.message);
      return;
    }

    const { query } = parsed;
    lastRequest.current = { query };
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setError(null);
    setIsLoading(true);

    if (!force) {
      const cached = readCachedProfile(query);
      if (cached) {
        setReport({
          profile: cached.profile,
          source: 'cache',
          loadedAt: cached.savedAt,
          capturedAt: null,
          query,
        });
        setQueryInput(cached.profile.Username);
        setPlayerParam(query);
        setIsLoading(false);
        if (scroll) scheduleScroll(reportRef.current);
        return;
      }
    }

    try {
      const profile = await fetchProfile(query, controller.signal);
      if (controller.signal.aborted) return;

      writeCachedProfile(query, profile);
      setReport({
        profile,
        source: 'live',
        loadedAt: Date.now(),
        capturedAt: null,
        query,
      });
      setQueryInput(profile.Username);
      setPlayerParam(query);
      setIsLoading(false);
      if (scroll) scheduleScroll(reportRef.current);
    } catch (caught) {
      if (controller.signal.aborted) return;
      if (caught instanceof ProfileApiError && caught.kind === 'aborted') return;
      const message =
        caught instanceof ProfileApiError
          ? caught.message
          : 'Could not load the profile. Check your connection and try again.';
      setError(message);
      setIsLoading(false);
    }
  }, []);

  const loadDemo = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    const demo = createDemoReport();
    setReport(demo);
    setQueryInput(demo.profile.Username);
    setError(null);
    setIsLoading(false);
    setPlayerParam(null);
    scheduleScroll(reportRef.current);
  }, []);

  const handleSearchSubmit = useCallback(
    (rawQuery: string) => {
      void runSearch(rawQuery, { scroll: true });
    },
    [runSearch],
  );

  const handleRefresh = useCallback(() => {
    if (!report) return;
    void runSearch(report.query, { force: true, scroll: false });
  }, [report, runSearch]);

  const handleRetry = useCallback(() => {
    const query = lastRequest.current?.query ?? queryInput;
    void runSearch(query, { force: true, scroll: true });
  }, [queryInput, runSearch]);

  const handleShare = useCallback(async () => {
    if (!report) return;
    const url = new URL(window.location.href);
    url.searchParams.set('player', report.profile.Username);
    url.hash = '';
    const shareUrl = url.toString();
    const title = `droid-skills: ${report.profile.Username}`;
    const text = `Skill report for ${report.profile.Username} on osu!droid`;

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text, url: shareUrl });
        return;
      } catch (caught) {
        if (caught instanceof DOMException && caught.name === 'AbortError') return;
      }
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        showToast('Profile link copied');
        return;
      }
    } catch {
      showToast('Could not copy the link. Copy it from the address bar.');
      return;
    }

    if (copyWithFallback(shareUrl)) showToast('Profile link copied');
    else showToast('Could not copy the link. Copy it from the address bar.');
  }, [report, showToast]);

  useEffect(() => {
    if (!initialQuery) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (!cancelled) void runSearch(initialQuery, { scroll: false });
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [initialQuery, runSearch]);

  useEffect(
    () => () => {
      abortRef.current?.abort();
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  const analysis = useMemo(() => (report ? analyzeProfile(report.profile) : null), [report]);
  const searchError = report ? error : null;
  const reportKey = report
    ? `${report.profile.UserId}-${report.source === 'demo' ? 'demo' : report.loadedAt}`
    : 'none';

  // Sections start hidden only when we can actually un-hide them again, so a
  // missing IntersectionObserver or a reduced-motion preference never leaves
  // content invisible.
  const motionReady = useMemo(
    () =>
      typeof window !== 'undefined' &&
      typeof window.IntersectionObserver === 'function' &&
      !prefersReducedMotion(),
    [],
  );

  useEffect(() => {
    if (!motionReady) return;
    const nodes = Array.from(document.querySelectorAll<HTMLElement>('.reveal'));
    if (nodes.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.05 },
    );
    nodes.forEach((node) => observer.observe(node));

    // A new report remounts its sections, so they need watching again.
    return () => observer.disconnect();
  }, [motionReady, reportKey]);

  return (
    <div className={`app${motionReady ? ' js-motion' : ''}`}>
      <a className="skip-link" href="#report">
        Skip to report
      </a>

      <SiteHeader />

      <main>
        <Hero
          query={queryInput}
          onQueryChange={setQueryInput}
          onSubmit={handleSearchSubmit}
          isLoading={isLoading}
          error={searchError}
        />

        <div
          className={`container report-shell${isLoading && report ? ' is-refreshing' : ''}`}
          id="report"
          ref={reportRef}
          tabIndex={-1}
          aria-busy={isLoading}
        >
          {!report && isLoading ? <ReportSkeleton /> : null}

          {!report && !isLoading && error ? (
            <ReportFallback message={error} onRetry={handleRetry} onDemo={loadDemo} />
          ) : null}

          {report && analysis ? (
            <div className="report" key={reportKey}>
              <PlayerCard
                profile={report.profile}
                analysis={analysis}
                source={report.source}
                loadedAt={report.loadedAt}
                capturedAt={report.capturedAt}
                isRefreshing={isLoading}
                onRefresh={handleRefresh}
                onShare={() => {
                  void handleShare();
                }}
              />
              <SkillsSection analysis={analysis} />
              <FormSection profile={report.profile} />
              <InsightsSection profile={report.profile} />
              <PlaysSection profile={report.profile} />
            </div>
          ) : null}
        </div>

        <MethodSection />
      </main>

      <SiteFooter />

      {toast ? (
        // <output> already announces itself as a polite live region, so no
        // explicit role is needed here.
        <output className="toast">{toast}</output>
      ) : null}
    </div>
  );
}
