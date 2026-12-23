import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import type { MeasuredProject } from '../../domain/metrics';
import { ownerOf, repositoryOf } from '../../domain/project';
import type { Metric } from '../../domain/ranking';
import type { TopicId } from '../../domain/topics';
import { type I18n, useI18n } from '../../i18n';
import { formatMetric } from '../metricText';
import { Avatar } from '../ui/Avatar';
import { StarCount } from '../ui/StarCount';
import { type Dot, layoutRadar, MARKER_RADIUS, type Ring, type Sector } from './layout';

interface RadarChartProps {
  projects: readonly MeasuredProject[];
  metric: Metric;
  topic: TopicId | '';
  /** The project to highlight. */
  focus: MeasuredProject | undefined;
  /** Whether the highlight comes from the pointer, which shows the tooltip. */
  hovering: boolean;
  /** Height of the screen that is taken by what surrounds the chart. */
  reserved: number;
  onSelect: (project: MeasuredProject) => void;
  onHover: (project: MeasuredProject | undefined) => void;
  onSelectTopic: (topic: TopicId) => void;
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

interface SectorRimProps {
  sector: Sector;
  radius: number;
  active: boolean;
  label: string;
  onSelect: () => void;
}

/**
 * The rim of a sector: an arc and the name of the topic set along it. Names
 * in the lower half run the other way round so that none is upside down.
 * A click narrows the page to the topic.
 */
function SectorRim({ sector, radius, active, label, onSelect }: SectorRimProps) {
  const lowerHalf = Math.sin((sector.from + sector.to) / 2) > 0;
  const text = radius + (lowerHalf ? 33 : 20);
  const path = lowerHalf
    ? `M${point(text, sector.to)} A${text} ${text} 0 0 0 ${point(text, sector.from)}`
    : `M${point(text, sector.from)} A${text} ${text} 0 0 1 ${point(text, sector.to)}`;
  const arc = radius + 8;
  const inset = 0.035;
  const id = `sector-${sector.topic}`;
  return (
    // biome-ignore lint/a11y/useSemanticElements: SVG has no button element
    <g
      className={active ? 'rim active' : 'rim'}
      role="button"
      tabIndex={0}
      aria-label={label}
      onClick={onSelect}
      onKeyDown={onActivate(onSelect)}
    >
      <path
        className="rimArc"
        d={`M${point(arc, sector.from + inset)} A${arc} ${arc} 0 0 1 ${point(arc, sector.to - inset)}`}
      />
      <path id={id} d={path} fill="none" />
      <text className="rimName">
        <textPath href={`#${id}`} startOffset="50%" textAnchor="middle">
          {sector.label}
        </textPath>
      </text>
    </g>
  );
}

export function RadarChart(props: RadarChartProps) {
  const { projects, metric, topic, focus, hovering, onSelect, onHover } = props;
  const i18n = useI18n();
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(700);
  const [screen, setScreen] = useState(() => window.innerHeight);

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) setWidth(entry.contentRect.width);
      setScreen(window.innerHeight);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const chart = layoutRadar(projects, metric, width, topic, screen - props.reserved);
  const { centerX, centerY, outerRadius: R } = chart;
  const describe = (project: MeasuredProject) => formatMetric(project, metric, i18n);
  const focused: Dot | undefined = chart.dots.find((dot) => dot.project.id === focus?.id);
  const activeSector = focused ? chart.sectors[focused.sector] : undefined;
  const plated = new Set(chart.plates.map((plate) => plate.project.id));
  const first = chart.plates[0]?.project.id;
  const bands = [...chart.rings].reverse();

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: only clears the hover highlight
    <div ref={container} className="scope" onMouseLeave={() => onHover(undefined)}>
      {/* Plates and the tooltip are placed in the coordinates of the drawing. */}
      <div className="scopeArea" style={{ height: chart.height }}>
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
            {/* The scale as bands of two tones, so no ring has to be drawn as a line. */}
            {bands.map((ring, index) => (
              <circle
                key={ring.value}
                className={index % 2 === 0 ? 'scopeBand' : 'scopeBand alternate'}
                r={ring.radius}
              />
            ))}
            {activeSector && (
              <path
                className="scopeWedge"
                d={`M0 0L${point(R, activeSector.from)} A${R} ${R} 0 0 1 ${point(R, activeSector.to)}Z`}
              />
            )}
            {/* The key restarts the sweep when the view changes. */}
            <g className="scopeSweep" key={topic + metric}>
              <path
                d={`M0 0L0 ${-R} A${R} ${R} 0 0 1 ${point(R, -Math.PI / 6)}Z`}
                fill="url(#beam)"
              />
            </g>
            {chart.sectors.map((sector) => (
              <SectorRim
                key={sector.topic}
                sector={sector}
                radius={R}
                active={sector === activeSector}
                label={i18n.m.radar.showTopic(sector.label)}
                onSelect={() => props.onSelectTopic(sector.topic)}
              />
            ))}
          </g>

          {/*
          The dots are for the pointer only. Every project is also a row in the
          results table, which is the keyboard and screen reader path, and the
          leading projects are reachable through their name plates.
        */}
          {[...chart.dots].reverse().map(({ project, x, y, radius, loss }, index, all) => {
            const marked = plated.has(project.id);
            const lead = project.id === first;
            return (
              // biome-ignore lint/a11y/noStaticElementInteractions: see the comment above
              <g
                key={project.id}
                className={`dot${loss ? ' loss' : ''}${marked ? ' marked' : ''}${lead ? ' lead' : ''}`}
                transform={`translate(${x} ${y})`}
                onMouseEnter={() => onHover(project)}
                onClick={() => onSelect(project)}
              >
                <circle r={Math.max(9, radius + 3)} fill="transparent" />
                {/* Leaders appear last, so the eye ends on them. */}
                <g
                  className="dotBody"
                  style={{ animationDelay: `${Math.round((index / all.length) * 520)}ms` }}
                >
                  {marked ? (
                    <>
                      <circle className="markRing" r={lead ? MARKER_RADIUS + 5 : MARKER_RADIUS} />
                      <circle className="markCore" r={lead ? 11 : 8} />
                    </>
                  ) : (
                    <circle className="dotCore" r={radius} />
                  )}
                </g>
                {!marked && project.id === focus?.id && (
                  <circle className="dotHalo" r={radius + 5} />
                )}
              </g>
            );
          })}

          {/* The scale is drawn over the dots, which would otherwise hide its figures. */}
          <g className="scopeScale" transform={`translate(${centerX},${centerY})`}>
            {chart.rings.map((ring) => (
              <text key={ring.value} x={5} y={-ring.radius - 5}>
                {scaleLabel(ring, metric, i18n)}
              </text>
            ))}
          </g>
        </svg>

        {chart.plates.map(({ project, anchorX, top, side }, rank) => (
          <button
            type="button"
            key={project.id}
            className={`plate ${side}${rank === 0 ? ' lead' : ''}${project.id === focus?.id ? ' active' : ''}`}
            style={{
              top,
              ...(side === 'right' ? { left: anchorX } : { right: chart.width - anchorX }),
              animationDelay: `${520 + (chart.plates.length - rank) * 70}ms`,
            }}
            onClick={() => onSelect(project)}
            onMouseEnter={() => onHover(project)}
            onFocus={() => onHover(project)}
          >
            <Avatar project={project} />
            <span>
              <strong>{repositoryOf(project)}</strong>
              <b>{describe(project)}</b>
            </span>
          </button>
        ))}

        {hovering && focused && !plated.has(focused.project.id) && (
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
    </div>
  );
}
