import type { DroidProfile } from '../types/osudroid';
import { getAccuracyTrend, getGradeBreakdown, getPpConcentration } from '../lib/charts';
import { TrendChart } from './TrendChart';
import { GradeDonut } from './GradeDonut';

interface FormSectionProps {
  profile: DroidProfile;
}

export function FormSection({ profile }: FormSectionProps) {
  const trend = getAccuracyTrend(profile.Last50Scores);
  const grades = getGradeBreakdown(profile.Top50Plays);
  const top5Share = getPpConcentration(profile.Top50Plays, 5);

  return (
    <section id="form" className="section reveal" aria-labelledby="form-title">
      <div className="section-head">
        <h2 id="form-title">Recent form</h2>
        <p>
          Accuracy across the last 50 plays, plus the grades that make up the top 50. Spikes and
          drops show where runs start and stop.
        </p>
      </div>

      <div className="form-layout">
        <TrendChart points={trend} />
        <GradeDonut segments={grades} top5Share={top5Share} />
      </div>
    </section>
  );
}
