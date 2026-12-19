import type { KeyboardEvent } from 'react';
import type { SkillKey, SkillScore } from '../lib/skills';

interface SkillRadarProps {
  skills: SkillScore[];
  activeKey: SkillKey;
  onActivate: (key: SkillKey) => void;
}

const VIEW_WIDTH = 540;
const VIEW_HEIGHT = 460;
const CX = 270;
const CY = 232;
const RADIUS = 138;
const LABEL_RADIUS = RADIUS + 30;
const LEVELS = [0.25, 0.5, 0.75, 1];

function polarPoint(index: number, radius: number): { x: number; y: number } {
  const angle = (-90 + index * 60) * (Math.PI / 180);
  return {
    x: CX + radius * Math.cos(angle),
    y: CY + radius * Math.sin(angle),
  };
}

function polarAnglePoint(angle: number, radius: number): { x: number; y: number } {
  const radians = angle * (Math.PI / 180);
  return {
    x: CX + radius * Math.cos(radians),
    y: CY + radius * Math.sin(radians),
  };
}

function sectorPoints(index: number): string {
  const axisAngle = -90 + index * 60;
  const points = [{ x: CX, y: CY }];

  for (let angle = axisAngle - 30; angle <= axisAngle + 30; angle += 10) {
    points.push(polarAnglePoint(angle, RADIUS));
  }

  return pointsAttr(points);
}

function pointsAttr(points: Array<{ x: number; y: number }>): string {
  return points.map((point) => `${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(' ');
}

export function SkillRadar({ skills, activeKey, onActivate }: SkillRadarProps) {
  const valuePoints = skills.map((skill, index) => {
    const scale = Math.max(0, Math.min(100, skill.value)) / 100;
    return polarPoint(index, RADIUS * scale);
  });

  const handleKeyDown = (event: KeyboardEvent<SVGGElement>, key: SkillKey) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onActivate(key);
    }
  };

  return (
    <figure className="radar">
      <svg
        className="radar__svg"
        viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        role="group"
        aria-label="Radar of six skill axes. Select a vertex or use the skill list."
      >
        <defs>
          <linearGradient id="radar-fill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f472b6" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#f472b6" stopOpacity="0.12" />
          </linearGradient>
        </defs>

        <g className="radar__grid" aria-hidden="true">
          {LEVELS.map((level) => (
            <polygon
              key={level}
              points={pointsAttr(skills.map((_, index) => polarPoint(index, RADIUS * level)))}
              className={level === 1 ? 'radar__ring radar__ring--outer' : 'radar__ring'}
            />
          ))}
          {skills.map((skill, index) => {
            const end = polarPoint(index, RADIUS);
            return (
              <line
                key={skill.key}
                x1={CX}
                y1={CY}
                x2={end.x}
                y2={end.y}
                className="radar__spoke"
              />
            );
          })}
        </g>

        <g className="radar__shape" aria-hidden="true">
          <polygon points={pointsAttr(valuePoints)} fill="url(#radar-fill)" />
          <polygon points={pointsAttr(valuePoints)} className="radar__outline" />
        </g>

        <g className="radar__sectors" aria-hidden="true">
          {skills.map((skill, index) => (
            <polygon
              key={skill.key}
              points={sectorPoints(index)}
              className="radar__sector"
              onPointerEnter={() => onActivate(skill.key)}
              onClick={() => onActivate(skill.key)}
            />
          ))}
        </g>

        {skills.map((skill, index) => {
          const labelPoint = polarPoint(index, LABEL_RADIUS);
          const angle = -90 + index * 60;
          const anchor =
            index === 0 || index === 3 ? 'middle' : angle > -90 && angle < 90 ? 'start' : 'end';

          return (
            <g
              key={skill.key}
              className="radar__label-button"
              role="button"
              tabIndex={0}
              aria-label={`Select ${skill.label} skill`}
              aria-pressed={skill.key === activeKey}
              onClick={() => onActivate(skill.key)}
              onFocus={() => onActivate(skill.key)}
              onPointerEnter={() => onActivate(skill.key)}
              onKeyDown={(event) => handleKeyDown(event, skill.key)}
            >
              <text
                x={labelPoint.x}
                y={labelPoint.y + 6}
                textAnchor={anchor}
                className={`radar__label${skill.key === activeKey ? ' is-active' : ''}`}
              >
                {skill.shortLabel}
              </text>
            </g>
          );
        })}

        {skills.map((skill, index) => {
          const point = valuePoints[index];
          if (!point) return null;
          const active = skill.key === activeKey;
          const spokeEnd = polarPoint(index, RADIUS);

          return (
            <g key={skill.key}>
              {active ? (
                <line
                  x1={CX}
                  y1={CY}
                  x2={spokeEnd.x}
                  y2={spokeEnd.y}
                  className="radar__active-spoke"
                  aria-hidden="true"
                />
              ) : null}
              <g
                className={`radar__point${active ? ' is-active' : ''}`}
                transform={`translate(${point.x} ${point.y})`}
                role="button"
                tabIndex={0}
                aria-label={`${skill.label}: ${skill.value} out of 100`}
                aria-pressed={active}
                onClick={() => onActivate(skill.key)}
                onFocus={() => onActivate(skill.key)}
                onPointerEnter={() => onActivate(skill.key)}
                onKeyDown={(event) => handleKeyDown(event, skill.key)}
              >
                <circle r="10" className="radar__hit" />
                <circle r="14" className="radar__halo" style={{ stroke: skill.color }} />
                <circle
                  r={active ? 7.5 : 5}
                  className="radar__dot"
                  style={{ fill: active ? skill.color : '#ffffff', stroke: skill.color }}
                />
              </g>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
