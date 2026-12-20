import { SKILL_META } from '../lib/skills';
import { ExternalLinkIcon, InfoIcon } from './Icons';

export function MethodSection() {
  return (
    <section id="method" className="section section--method reveal" aria-labelledby="method-title">
      <div className="container">
        <div className="section-head">
          <h2 id="method-title">How the index works</h2>
          <p>
            droid-skills is an independent fan tool. It reads the public osu!droid API 2.3.0 and is not
            affiliated with the game's developers.
          </p>
        </div>

        <div className="method-layout">
        <div className="panel method-card">
          <div className="formula">
            <span className="formula__label">Skill index</span>
            <p className="formula__main">
              mean of six axes <span>× 10</span>
            </p>
            <p className="formula__text">
              Each axis runs from 0 to 100. The base comes from overall PP. Signals from your top
              25 plays then adjust it: accuracy, mods, combo kept, and the spread of results. The
              index is not PP and not an official rating.
            </p>
          </div>

          <ul className="method-skills">
            {SKILL_META.map((skill) => (
              <li key={skill.key}>
                <span
                  className="method-skills__dot"
                  style={{ backgroundColor: skill.color }}
                  aria-hidden="true"
                />
                <div>
                  <h3>{skill.label}</h3>
                  <p>{skill.description}</p>
                </div>
              </li>
            ))}
          </ul>

          <details className="formula-details">
            <summary>Base formula and weights</summary>
            <div className="formula-details__body">
              <code>base = 100 × (1 − e^−(OverallPP / 3200)^0.72)</code>
              <p>
                Maps in the top 25 are weighted by 0.94 per rank, so each lower play counts a little
                less. The share of speed mods and the average rate set Speed. HD, HR, and EZ adjust
                Reading; EZ also lowers Precision and Aim. Clean finishes and combo set Stamina.
                Accuracy spread sets Consistency.
              </p>
              <p>
                With fewer than ten rated plays, signals mix with a neutral 0.5 so one lucky run
                cannot produce a 100. Plays without PP are left out.
              </p>
            </div>
          </details>

          <div className="method-callout">
            <InfoIcon size={19} />
            <p>
              The public API does not include beatmap stars, BPM, or length. This is an estimate
              from profile data, not a replay analysis. Axis names describe habits in your top
              scores; they do not guarantee in-game skill.
            </p>
          </div>

          <a
            className="text-link"
            href="https://new.osudroid.moe/api2/docs"
            target="_blank"
            rel="noreferrer noopener"
          >
            osu!droid Public API 2 documentation
            <ExternalLinkIcon size={16} />
          </a>
        </div>

        <div className="method-faq">
          <details className="faq-item" open>
            <summary>Is this an official rating?</summary>
            <p>
              No. droid-skills is a fan tool. The index does not affect the game, PP, or your official
              profile. It puts six habits on one radar so you can compare them at a glance.
            </p>
          </details>

          <details className="faq-item">
            <summary>How is the play style picked?</summary>
            <p>
              The report matches the same public numbers against a catalogue of 35 styles and
              keeps one winner. Rare habits win over generic ones: a profile that plays mostly
              with FL becomes The Flashlight Oracle before any broad reading applies, and the
              card shows the two or three facts behind the pick.
            </p>
          </details>

          <details className="faq-item">
            <summary>Why are BPM and beatmap stars missing?</summary>
            <p>
              The profile endpoint returns top plays and recent scores without star rating, BPM, or
              map length. Speed uses DT, NC, and CS rate values. Stamina uses combo and scores
              without misses. That is enough to compare play styles, not to measure mechanics
              exactly.
            </p>
          </details>

          <details className="faq-item">
            <summary>Where do the data live?</summary>
            <p>
              Your browser requests the profile from new.osudroid.moe. A successful response stays
              in localStorage for 15 minutes so a repeated search does not send another request.
              droid-skills has no backend of its own.
            </p>
          </details>

          <details className="faq-item">
            <summary>Why did my score change after Refresh?</summary>
            <p>
              The API recalculates the top 50 when you set new scores. A cached profile can be up to
              15 minutes old; Refresh always asks for fresh data. If the server is down, the last
              loaded profile stays on screen with an error notice.
            </p>
          </details>

          <details className="faq-item">
            <summary>Why is Reading low on a high-PP profile?</summary>
            <p>
              Each axis describes one habit. EZ lowers Reading, and maps without HD, HR, or a faster
              rate add no bonus there. A player who farms with EZ can score higher on Aim and
              Precision than on Reading.
            </p>
          </details>
        </div>
        </div>
      </div>
    </section>
  );
}
