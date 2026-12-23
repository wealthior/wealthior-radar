import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import type { MeasuredProject } from '../../domain/metrics';
import { ownerOf, repositoryOf } from '../../domain/project';
import type { Metric } from '../../domain/ranking';
import type { TopicId } from '../../domain/topics';
import { type I18n, useI18n } from '../../i18n';
import { formatMetric } from '../metricText';
import { Avatar } from '../ui/Avatar';
import { StarCount } from '../ui/StarCount';
import { type Dot, layoutRadar, type Ring, type Sector } from './layout';

interface RadarChartProps {
  projects: readonly MeasuredProject[];
  metric: Metric;
  topic: TopicId | '';
  /** The project to highlight. */
  focus: MeasuredProject | undefined;
  /** Whether the highlight comes from the pointer, which shows the tooltip. */
  hovering: boolean;
  onSelect: (project: MeasuredProject) => void;
  onHover: (project: MeasuredProject | undefined) => void;
}

const point = (radius: number, angle: number) =>
  `${radius * Math.cos(angle)} ${radius * Math.sin(angle)}`;

/** Activate on Enter and Space like a native button. */
const onActivate = (action: () => void) => (event: KeyboardEvent) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  action();
};

/** `1200` becomes `1.2k`, so the scale stays readable on the rings. */
function scaleLabel(ring: Ring, metric: Metric, { m }: I18n): string {
  // Only a change can be none; a total at the centre is simply zero.
  if (ring.value === 0)
    return metric === 'starDelta' || metric === 'growthPercent' ? m.radar.centre : '0';
  const amount = ring.value >= 1000 ? `${ring.value / 1000}k` : String(ring.value);
  if (metric === 'growthPercent') return `+${amount}%`;
  return metric === 'starDelta' ? `+${amount}` : amount;
}

/**
 * The name of a topic, set along the rim. Names in the lower half run the
 * other way round so that none of them is upside down.
 */
function SectorName({
  sector,
  radius,
  active,
}: {
  sector: Sector;
  radius: number;
  active: boolean;
}) {
  const lowerHalf = Math.sin((sector.from + sector.to) / 2) > 0;
  const r = radius + (lowerHalf ? 21 : 10);
  const path = lowerHalf
    ? `M${point(r, sector.to)} A${r} ${r} 0 0 0 ${point(r, sector.from)}`
    : `M${point(r, sector.from)} A${r} ${r} 0 0 1 ${point(r, sector.to)}`;
  const id = `sector-${sector.topic}`;
  return (
    <>
      <path id={id} d={path} fill="none" />
      <text className={active ? 'scopeSector active' : 'scopeSector'}>
        <textPath href={`#${id}`} startOffset="50%" textAnchor="middle">
          {sector.label}
        </textPath>
      </text>
    </>
  );
}

export function RadarChart(props: RadarChartProps) {
  const { projects, metric, topic, focus, hovering, onSelect, onHover } = props;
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
  const { centerX, centerY, outerRadius: R } = chart;
  const describe = (project: MeasuredProject) => formatMetric(project, metric, i18n);
  const focused: Dot | undefined = chart.dots.find((dot) => dot.project.id === focus?.id);
  const activeSector = hovering && focused ? chart.sectors[focused.sector] : undefined;

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: only clears the hover highlight
    <div ref={container} className="scope" onMouseLeave={() => onHover(undefined)}>
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset cannot wrap SVG content */}
      <svg
        viewBox={`0 0 ${chart.width} ${chart.height}`}
        width="100%"
        height={chart.height}
        role="group"
        aria-label={i18n.m.radar.chartLabel}
      >
        <defs>
          <linearGradient id="beam" x1="0%" y1="0%" x2="100%" y2="55%">
            <stop className="beamFrom" />
            <stop className="beamTo" offset="100%" />
          </linearGradient>
        </defs>

        <g transform={`translate(${centerX},${centerY})`}>
          <circle className="scopeDisc" r={R} />
          {activeSector && (
            <path
              className="scopeWedge"
              d={`M0 0L${point(R, activeSector.from)} A${R} ${R} 0 0 1 ${point(R, activeSector.to)}Z`}
            />
          )}
          {chart.sectors.map((sector) => (
            <path key={sector.topic} className="scopeSpoke" d={`M0 0L${point(R, sector.from)}`} />
          ))}
          {chart.rings.map((ring) => (
            <circle key={ring.value} className="scopeRing" r={ring.radius} />
          ))}
          {/* The key restarts the sweep when the view changes. */}
          <g className="scopeSweep" key={topic + metric}>
            <path
              d={`M0 0L0 ${-R} A${R} ${R} 0 0 1 ${point(R, -Math.PI / 6)}Z`}
              fill="url(#beam)"
            />
          </g>
          {chart.sectors.map((sector) => (
            <SectorName
              key={sector.topic}
              sector={sector}
              radius={R}
              active={sector === activeSector}
            />
          ))}
        </g>

        {/*
          The dots are for the pointer only. Every project is also a row in the
          results table, which is the keyboard and screen reader path, and the
          leading projects are reachable through the callouts below.
        */}
        {[...chart.dots].reverse().map(({ project, x, y, radius, loss }, index, all) => (
          // biome-ignore lint/a11y/noStaticElementInteractions: see the comment above
          <g
            key={project.id}
            className={loss ? 'dot loss' : 'dot'}
            transform={`translate(${x} ${y})`}
            onMouseEnter={() => onHover(project)}
            onClick={() => onSelect(project)}
          >
            <circle r={Math.max(9, radius + 3)} fill="transparent" />
            <circle
              className="dotCore"
              r={radius}
              // Leaders appear last, so the eye ends on them.
              style={{ animationDelay: `${Math.round((index / all.length) * 420)}ms` }}
            />
            {project.id === focus?.id && <circle className="dotHalo" r={radius + 5} />}
          </g>
        ))}

        {/* The scale is drawn over the dots, which would otherwise hide its figures. */}
        <g className="scopeScale" transform={`translate(${centerX},${centerY})`}>
          {chart.rings.map((ring) => (
            <text key={ring.value} x={5} y={-ring.radius - 5}>
              {scaleLabel(ring, metric, i18n)}
            </text>
          ))}
        </g>

        {chart.callouts.map(({ project, box, leader, text }) => (
          // biome-ignore lint/a11y/useSemanticElements: SVG has no button element
          <g
            key={project.id}
            className={project.id === focus?.id ? 'callout active' : 'callout'}
            role="button"
            tabIndex={0}
            aria-label={`${project.name} · ${describe(project)}`}
            onClick={() => onSelect(project)}
            onKeyDown={onActivate(() => onSelect(project))}
            onMouseEnter={() => onHover(project)}
            onFocus={() => onHover(project)}
          >
            <path className="calloutLeader" d={leader} />
            <rect className="calloutBox" {...box} rx="5" />
            <text className="calloutName" x={box.x + 9} y={box.y + 17} fontSize={13}>
              {text}
            </text>
            <text className="calloutValue" x={box.x + 9} y={box.y + 33} fontSize={12.5}>
              {describe(project)}
            </text>
          </g>
        ))}
      </svg>

      {hovering && focused && (
        <div
          className={focused.x > centerX ? 'scopeTip left' : 'scopeTip'}
          style={{ left: focused.x, top: focused.y }}
          role="presentation"
        >
          <Avatar project={focused.project} />
          <span>
            <strong>{repositoryOf(focused.project)}</strong>
            <small>{ownerOf(focused.project)}</small>
          </span>
          <span className="scopeTipValue">
            <b className={focused.loss ? 'neg' : ''}>{describe(focused.project)}</b>
            <small>
              <StarCount value={focused.project.stars} />
            </small>
          </span>
        </div>
      )}
    </div>
  );
}
