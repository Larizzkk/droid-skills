import type { DroidProfile } from '../types/osudroid';
import { ActivityCard } from './ActivityCard';
import { DecayCard } from './DecayCard';
import { JudgementCard } from './JudgementCard';

interface InsightsSectionProps {
  profile: DroidProfile;
}

export function InsightsSection({ profile }: InsightsSectionProps) {
  return (
    <section id="insights" className="section reveal" aria-labelledby="insights-title">
      <div className="section-head">
        <h2 id="insights-title">Play patterns</h2>
        <p>
          What the judgement counters, the PP pool and the recent window say about how these plays
          were made.
        </p>
      </div>

      <div className="insights-layout">
        <DecayCard profile={profile} />
        <JudgementCard profile={profile} />
        <ActivityCard profile={profile} />
      </div>
    </section>
  );
}
