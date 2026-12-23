import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import type { MeasuredProject } from '../../domain/metrics';
import type { Metric } from '../../domain/ranking';
import type { TopicId } from '../../domain/topics';
import { useI18n } from '../../i18n';
import { formatMetric } from '../metricText';
import { layoutRadar } from './layout';

interface RadarChartProps {
  projects: readonly MeasuredProject[];
  metric: Metric;
  topic: TopicId | '';
  /** The project to highlight. */
  focus: MeasuredProject | undefined;
  onSelect: (project: MeasuredProject) => void;
  onHover: (project: MeasuredProject | undefined) => void;
}

const RINGS = [0.19, 0.4, 0.6, 0.8, 1];
const TICKS = 120;

/** Activate on Enter and Space like a native button. */
const onActivate = (action: () => void) => (event: KeyboardEvent) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  action();
};

export function RadarChart({ projects, metric, topic, focus, onSelect, onHover }: RadarChartProps) {
  const i18n = useI18n();
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(700);

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) setWidth(entry.contentRect.width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const chart = layoutRadar(projects, metric, width, topic);
  const { centerX, centerY, outerRadius: R, compact } = chart;
  const sectorArc = `M0 ${-R} A ${R} ${R} 0 0 1 ${R * 0.866} ${-R / 2}`;
  const describe = (project: MeasuredProject) => formatMetric(project, metric, i18n);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: only clears the hover highlight
    <div ref={container} className="radarArt" onMouseLeave={() => onHover(undefined)}>
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset cannot wrap SVG content */}
      <svg
        viewBox={`0 0 ${chart.width} ${chart.height}`}
        width="100%"
        height={chart.height}
        role="group"
        aria-label={i18n.m.radar.chartLabel}
      >
        <defs>
          <pattern id="dotgrid" width="15" height="15" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r=".82" fill="var(--grid)" />
          </pattern>
          <radialGradient id="disc">
            <stop offset="0%" stopColor="var(--mint)" stopOpacity=".08" />
            <stop offset="100%" stopColor="var(--mint)" stopOpacity=".016" />
          </radialGradient>
          <linearGradient id="beam" x1="20%" y1="0%" x2="100%" y2="60%">
            <stop stopColor="var(--mint)" stopOpacity="0" />
            <stop offset="100%" stopColor="var(--mint)" stopOpacity=".23" />
          </linearGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#dotgrid)" opacity=".58" />

        <g transform={`translate(${centerX},${centerY})`}>
          <circle r={R} fill="url(#disc)" />
          {RINGS.map((ring, index) => (
            <circle
              key={ring}
              r={R * ring}
              fill="none"
              stroke="var(--ring)"
              strokeDasharray={index % 2 ? '2 4' : 'none'}
            />
          ))}
          {Array.from({ length: TICKS }, (_, tick) => {
            const major = tick % 5 === 0;
            return (
              <path
                // biome-ignore lint/suspicious/noArrayIndexKey: the ticks are a fixed scale
                key={tick}
                d={`M0 ${-R - 4}v${major ? -8 : -3}`}
                transform={`rotate(${(360 / TICKS) * tick})`}
                stroke="var(--ring)"
                strokeWidth={major ? 1.6 : 1}
              />
            );
          })}
          {chart.sectorColors.map((color, sector) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the six sectors never change
            <g key={sector} transform={`rotate(${60 * sector})`}>
              <path d={`M0 0V-${R}`} stroke="var(--ring)" strokeDasharray="3 5" />
              <path
                d={sectorArc}
                stroke={color}
                fill="none"
                strokeOpacity=".55"
                strokeDasharray={`${R * 1.02} 12`}
              />
            </g>
          ))}
          {/* The key restarts the sweep animation when the view changes. */}
          <g className="sweep" key={topic + metric}>
            <path d={`M0 0L0 ${-R} A ${R} ${R} 0 0 1 ${R * 0.866} ${-R / 2}Z`} fill="url(#beam)" />
            <path d={`M0 0L${R * 0.866} ${-R / 2}`} stroke="var(--mint)" opacity=".57" />
          </g>
          <path d="M-6 0H6M0-6V6" stroke="var(--mint)" strokeWidth="1.5" />
        </g>

        {/*
          The dots are for the pointer only. Every project is also a row in the
          results table, which is the keyboard and screen reader path, and the
          leading projects are reachable through the callouts below.
        */}
        {[...chart.dots].reverse().map(({ project, x, y, radius, color }) => (
          // biome-ignore lint/a11y/noStaticElementInteractions: see the comment above
          <g
            key={project.id}
            className="signal"
            transform={`translate(${x} ${y})`}
            onMouseEnter={() => onHover(project)}
            onClick={() => onSelect(project)}
          >
            <title>{`${project.name} · ${describe(project)}`}</title>
            <circle r={Math.max(7, radius + 2)} fill="transparent" />
            <circle r={radius + 2.4} fill={color} opacity=".13" />
            <circle r={radius} fill={color} stroke="var(--plate)" strokeWidth=".8" opacity=".97" />
            {project.id === focus?.id && (
              <circle r={radius + 5} fill="none" stroke={color} strokeWidth="1.5" />
            )}
          </g>
        ))}

        {chart.callouts.map(({ project, color, box, leader, text }) => {
          const focused = project.id === focus?.id;
          return (
            // biome-ignore lint/a11y/useSemanticElements: SVG has no button element
            <g
              key={project.id}
              className="callout"
              role="button"
              tabIndex={0}
              aria-label={`${project.name} · ${describe(project)}`}
              onClick={() => onSelect(project)}
              onKeyDown={onActivate(() => onSelect(project))}
              onFocus={() => onHover(project)}
            >
              <path d={leader} stroke={color} strokeOpacity={focused ? 0.94 : 0.53} fill="none" />
              <rect
                {...box}
                rx="6"
                fill="var(--plate)"
                stroke={focused ? color : 'var(--border)'}
              />
              <text
                x={box.x + 9}
                y={box.y + 16}
                fill="var(--fg)"
                fontSize={compact ? 10.5 : 12.4}
                fontWeight="650"
              >
                {text}
              </text>
              <text
                x={box.x + 9}
                y={box.y + 31}
                fill={color}
                className="mono"
                fontSize={compact ? 11 : 12}
              >
                {describe(project)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
