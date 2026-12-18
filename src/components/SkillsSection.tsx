import { useState } from 'react';
import type { SkillAnalysis, SkillKey, SkillScore } from '../lib/skills';
import { SkillRadar } from './SkillRadar';
import { SparkIcon } from './Icons';

interface SkillsSectionProps {
  analysis: SkillAnalysis;
}

export function SkillsSection({ analysis }: SkillsSectionProps) {
  const [activeKey, setActiveKey] = useState<SkillKey>(analysis.strongest.key);
  const activeSkill: SkillScore =
    analysis.skills.find((skill) => skill.key === activeKey) ?? analysis.strongest;
  const topPlayCount = 50;

  return (
    <section id="skills" className="section reveal" aria-labelledby="skills-title">
      <div className="section-head">
        <h2 id="skills-title">Skill profile</h2>
        <p>
          Each axis runs from 0 to 100. Select a radar vertex or a skill row to see what feeds it.
        </p>
      </div>

      <div className="skills-layout">
        <div className="panel radar-panel">
          <div className="panel-head">
            <h3>Skill radar</h3>
            <span className="panel-note">0-100 per axis</span>
          </div>

          <SkillRadar skills={analysis.skills} activeKey={activeSkill.key} onActivate={setActiveKey} />

          <div className="radar-readout" aria-live="polite">
            <span
              className="radar-readout__dot"
              style={{ backgroundColor: activeSkill.color }}
              aria-hidden="true"
            />
            <div>
              <p className="radar-readout__title">
                {activeSkill.label} <strong>{activeSkill.value}</strong>
                <span>/ 100</span>
              </p>
              <p className="radar-readout__text">{activeSkill.description}</p>
            </div>
          </div>
        </div>

        <aside className="panel skills-side" aria-label="Skill index and axes">
          <div className="index-block">
            <p className="index-label">Skill index</p>
            <p className="index-value">
              {analysis.index}
              <span>/ 1000</span>
            </p>
            <h3>{analysis.archetype}</h3>
            <p className="index-blurb">{analysis.archetypeBlurb}</p>

            <div className="skill-highlights">
              <span>
                <i style={{ backgroundColor: analysis.strongest.color }} aria-hidden="true" />
                Strongest: {analysis.strongest.label.toLowerCase()} {analysis.strongest.value}
              </span>
              <span>
                <i style={{ backgroundColor: analysis.weakest.color }} aria-hidden="true" />
                Weakest: {analysis.weakest.label.toLowerCase()} {analysis.weakest.value}
              </span>
            </div>

            <p className="index-footnote">
              {analysis.ratedPlayCount > 0
                ? `Scored from ${analysis.ratedPlayCount} of ${topPlayCount} top plays with PP.`
                : 'No rated top plays yet.'}
            </p>
          </div>

          <div className="skill-list" role="group" aria-label="Skills">
            {analysis.skills.map((skill) => {
              const active = skill.key === activeSkill.key;
              return (
                <button
                  key={skill.key}
                  type="button"
                  className={`skill-row${active ? ' is-active' : ''}`}
                  aria-pressed={active}
                  onClick={() => setActiveKey(skill.key)}
                >
                  <span className="skill-row__top">
                    <span className="skill-row__name">
                      <i style={{ backgroundColor: skill.color }} aria-hidden="true" />
                      {skill.label}
                    </span>
                    <span className="skill-row__value">{skill.value}</span>
                  </span>
                  <span className="skill-row__track" aria-hidden="true">
                    <span
                      className="skill-row__fill"
                      style={{ width: `${skill.value}%`, backgroundColor: skill.color }}
                    />
                  </span>
                </button>
              );
            })}
          </div>

          <div className="advice">
            <span className="advice__icon" aria-hidden="true">
              <SparkIcon size={20} />
            </span>
            <div>
              <h3>What to work on</h3>
              <p>
                <strong>{analysis.weakest.label}.</strong> {analysis.advice}
              </p>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
