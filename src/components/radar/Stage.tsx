import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import type { MeasuredProject } from '../../domain/metrics';
import { ownerOf, repositoryOf } from '../../domain/project';
import type { Board, Metric } from '../../domain/ranking';
import { TOPICS, type TopicId } from '../../domain/topics';
import { useI18n } from '../../i18n';
import { formatMetric } from '../metricText';
import { Avatar } from '../ui/Avatar';
import { LOSS, TOPIC_COLOR, topicColor } from './colors';
import { bearingOf, cardColumn, closest, dialPoints, POINT_SIZE, placeLabels } from './geometry';
import { layoutDisc } from './layout';
import {
  BADGE,
  type Blip,
  beamAt,
  bezelWidth,
  type Model,
  paintRadar,
  paintRange,
  paintTravel,
  SWEEP,
  showRange,
  visibleLayers,
} from './paint';
import { createTerrain, PEAKS, type Summit, type Terrain } from './terrain';

export type Scene = 'radar' | 'peaks';

interface StageProps {
  board: Board;
  topic: TopicId | '';
  scene: Scene;
  /** The project the inspector shows. */
  picked: MeasuredProject;
  hovered?: MeasuredProject;
  onPick: (project: MeasuredProject) => void;
  onHover: (project: MeasuredProject | undefined) => void;
  onSelectTopic: (topic: TopicId | '') => void;
  /** The topic filter, which the stage lays out beside or above the dial. */
  children: ReactNode;
}

const LEADERS = 5;
const CARD_HEIGHT = 58;
const CARD_GAP = 12;
const SCENE_CHANGE = 1150;
const RANGE_RISE = 900;
/** Up to this width the names on the summits are set smaller, as in the style sheet. */
const COMPACT = 720;
/** Sizes of the names on the summits in pixels, following `.summit` in the style sheet. */
const SUMMIT_LABEL = {
  full: {
    stem: 34,
    gap: 8,
    leader: { font: 30, widest: 280, height: 70, icon: 44 },
    peak: { font: 20, widest: 190, height: 50, icon: 34 },
  },
  compact: {
    stem: 21,
    gap: 5,
    leader: { font: 21, widest: 140, height: 49, icon: 36 },
    peak: { font: 13.5, widest: 84, height: 36, icon: 26 },
  },
} as const;
/** Labels end a little above their summit and keep this distance from the sides. */
const LABEL_OFFSET = 10;
const EDGE = 34;
const TICKS = { wide: [10, 16, 20, 27], narrow: [6, 11, 14, 19] } as const;

let ruler: CanvasRenderingContext2D | null = null;

/** Width of a name on a summit in pixels. */
function nameWidth(name: string, font: number): number {
  ruler ??= document.createElement('canvas').getContext('2d');
  if (!ruler) return name.length * font * 0.56;
  ruler.font = `700 ${font}px "Schibsted Grotesk", system-ui, sans-serif`;
  // The style sheet sets the letters 2 % closer.
  return ruler.measureText(name).width - 0.02 * font * name.length + 2;
}

const prefersStill = () =>
  typeof matchMedia !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A ring of the scale as the dial labels it: "+1k", "+10%", "500". */
function scaleLabel(value: number, metric: Metric): string {
  const short = value >= 1000 ? `${value / 1000}k` : String(value);
  if (metric === 'growthPercent') return `+${short}%`;
  return metric === 'starDelta' ? `+${short}` : short;
}

/**
 * The stage of the page: one canvas that shows the ranking either as a radar
 * or as a mountain range, with the names and controls laid over it as real
 * elements. Every project can also be reached without the pointer, through
 * the cards, the ranking and the table below.
 */
export function Stage(props: StageProps) {
  const i18n = useI18n();
  const { m } = i18n;
  const { board, topic, scene, picked, hovered } = props;
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const arcs = useRef<(SVGPathElement | null)[]>([]);
  const pointer = useRef('mouse');
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [terrain, setTerrain] = useState<Terrain | null>(null);

  const { width, height } = size;
  const wide = width >= 1100;
  const named = width >= 480;
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.max(
    40,
    wide
      ? Math.min(196, height / 2 - 80)
      : named
        ? Math.min(width * 0.34, height * 0.36, 190)
        : Math.min(width / 2 - 30, height * 0.43),
  );

  const layout = useMemo(
    () => layoutDisc(board.projects, board.metric, radius, topic),
    [board, radius, topic],
  );
  const leaders = useMemo(() => board.projects.slice(0, LEADERS), [board]);
  const cards = useMemo(() => {
    if (!wide) return [];
    const dots = leaders.flatMap((project) => {
      const dot = layout.dots.find((item) => item.project.id === project.id);
      return dot ? [{ id: project.id, y: dot.y }] : [];
    });
    return cardColumn(dots, cx + radius + 150, cy, CARD_HEIGHT, CARD_GAP);
  }, [wide, leaders, layout, cx, cy, radius]);

  const model = useRef<Model>({
    width: 0,
    height: 0,
    wide: false,
    cx: 0,
    cy: 0,
    radius: 0,
    blips: new Map(),
    places: new Map(),
    cards: [],
    cardsSince: 0,
    points: new Float32Array(0),
    levels: new Uint8Array(0),
    rings: [],
    mix: scene === 'peaks' ? 1 : 0,
    rise: 1,
    focus: 0,
    picked: picked.id,
    hovered: -1,
    terrain: null,
    range: null,
    previousRange: null,
  });
  const motion = useRef({
    startedAt: 0,
    last: 0,
    change: null as { from: number; to: number; at: number } | null,
    risesSince: 0,
    ranking: null as Board | null,
    singleTopic: false,
    draw: () => {},
  });

  // The stage fills whatever room the page gives it.
  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Hand the layout to the painter. Dots keep their identity, so they move to
  // their new place instead of jumping when the topic, period or view changes.
  useEffect(() => {
    const state = model.current;
    const first = state.blips.size === 0;
    const still = prefersStill();
    const previous = state.blips;
    const next = new Map<number, Blip>();
    for (const dot of layout.dots) {
      const id = dot.project.id;
      const angle = Math.atan2(dot.y, dot.x);
      const reach = Math.hypot(dot.x, dot.y);
      const known = previous.get(id);
      const blip: Blip = known ?? {
        project: dot.project,
        color: '',
        size: dot.radius,
        angle,
        reach,
        targetAngle: angle,
        targetReach: reach,
        opacity: first || still ? 1 : 0,
        targetOpacity: 1,
        x: cx + dot.x,
        y: cy + dot.y,
      };
      blip.project = dot.project;
      blip.color = dot.loss ? LOSS : topicColor(dot.project);
      blip.size = dot.radius;
      // Take the short way round.
      blip.targetAngle =
        blip.angle + Math.atan2(Math.sin(angle - blip.angle), Math.cos(angle - blip.angle));
      blip.targetReach = reach;
      blip.targetOpacity = 1;
      if (still) {
        blip.angle = blip.targetAngle;
        blip.reach = reach;
        blip.opacity = 1;
      }
      next.set(id, blip);
    }
    if (!still)
      for (const [id, blip] of previous) {
        if (next.has(id)) continue;
        blip.targetOpacity = 0;
        next.set(id, blip);
      }
    state.blips = next;
    state.width = width;
    state.height = height;
    state.wide = wide;
    state.cx = cx;
    state.cy = cy;
    state.radius = radius;
    state.rings = layout.rings.map((ring) => ring.radius);
    state.places = new Map(leaders.map((project, place) => [project.id, place]));
    state.cards = cards;
    state.cardsSince = performance.now();
    motion.current.singleTopic = layout.sectors.length === 0;
    motion.current.draw();
  }, [layout, leaders, cards, width, height, wide, cx, cy, radius]);

  // The points of the dial follow its size.
  useEffect(() => {
    const state = model.current;
    state.points = dialPoints(radius, wide ? 7 : 6.4);
    state.levels = new Uint8Array(state.points.length / POINT_SIZE);
    motion.current.draw();
  }, [radius, wide]);

  useEffect(() => {
    model.current.picked = picked.id;
    model.current.hovered = hovered?.id ?? -1;
    motion.current.draw();
  }, [picked, hovered]);

  // The mountain range is drawn once per size and ranking, then only lit.
  useEffect(() => {
    if (scene !== 'peaks' || width === 0 || board.projects.length === 0) return;
    const state = model.current;
    const { stem, gap, leader } = SUMMIT_LABEL[width <= COMPACT ? 'compact' : 'full'];
    const headroom = LABEL_OFFSET + stem + leader.height + gap + leader.icon + 4;
    const next = createTerrain(board.projects, board.metric, width, height, wide, headroom);
    const ratio = Math.min(2, globalThis.devicePixelRatio || 1);
    const range = document.createElement('canvas');
    range.width = Math.round(width * ratio);
    range.height = Math.round(height * ratio);
    const context = range.getContext('2d');
    if (context) {
      context.scale(ratio, ratio);
      next.paint(context);
    }
    // A new ranking rises. A new size only redraws the one on screen.
    const isNewRanking = motion.current.ranking !== board;
    motion.current.ranking = board;
    motion.current.risesSince = performance.now();
    showRange(state, { terrain: next, range }, isNewRanking && !prefersStill());
    setTerrain(next);
    motion.current.draw();
  }, [scene, board, width, height, wide]);

  useEffect(() => {
    const state = model.current;
    const to = scene === 'peaks' ? 1 : 0;
    if (state.mix === to) return;
    if (prefersStill()) state.mix = to;
    else motion.current.change = { from: state.mix, to, at: performance.now() };
    motion.current.draw();
  }, [scene]);

  // The loop that paints. People who ask for reduced motion get single frames instead.
  useEffect(() => {
    const element = canvas.current;
    const g = element?.getContext('2d');
    if (!element || !g) return;
    const still = prefersStill();
    const run = motion.current;
    let request = 0;
    run.startedAt = performance.now();
    run.last = run.startedAt;

    const paint = (now: number) => {
      const state = model.current;
      if (state.width === 0) return;
      const ratio = Math.min(2, globalThis.devicePixelRatio || 1);
      const pixels = {
        width: Math.round(state.width * ratio),
        height: Math.round(state.height * ratio),
      };
      // Either side can change alone: a phone that hides its address bar only gets taller.
      if (element.width !== pixels.width || element.height !== pixels.height) {
        element.width = pixels.width;
        element.height = pixels.height;
      }
      const time = still ? SWEEP + 1 : Math.max(0, (now - run.startedAt) / 1000);
      const elapsed = Math.min(0.05, Math.max(0, (now - run.last) / 1000));
      run.last = now;
      if (run.change) {
        const progress = Math.min(1, (now - run.change.at) / SCENE_CHANGE);
        state.mix = run.change.from + (run.change.to - run.change.from) * progress;
        if (progress >= 1) run.change = null;
      }
      if (state.rise < 1) {
        state.rise = Math.min(1, (now - run.risesSince) / RANGE_RISE);
        if (state.rise === 1) state.previousRange = null;
      }
      const pull = still ? 1 : 1 - Math.exp(-elapsed * 5.5);
      state.focus += ((run.singleTopic ? 1 : 0) - state.focus) * pull;
      for (const [id, blip] of state.blips) {
        blip.angle += (blip.targetAngle - blip.angle) * pull;
        blip.reach += (blip.targetReach - blip.reach) * pull;
        blip.opacity +=
          (blip.targetOpacity - blip.opacity) * (still ? 1 : 1 - Math.exp(-elapsed * 8));
        blip.x = state.cx + blip.reach * Math.cos(blip.angle);
        blip.y = state.cy + blip.reach * Math.sin(blip.angle);
        if (blip.targetOpacity === 0 && blip.opacity < 0.01) state.blips.delete(id);
      }
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      g.clearRect(0, 0, state.width, state.height);
      const layers = visibleLayers(state);
      if (layers.radar) paintRadar(g, state, time, now);
      if (layers.range) paintRange(g, state, time);
      if (layers.travel) paintTravel(g, state);

      // The bezel answers the beam: a topic's arc is brightest while the beam is in its sector.
      const beam = beamAt(time);
      arcs.current.forEach((arc, sector) => {
        if (!arc) return;
        const inside = beam >= sector * 60 && beam < sector * 60 + 60;
        const since = beam < 0 ? 9 : (((beam - (sector * 60 + 60) + 360) % 360) / 360) * SWEEP;
        arc.style.opacity = String(inside ? 1 : 0.55 + 0.45 * Math.exp(-since / 1.2));
      });
    };
    // Scrolled out of sight, the stage stops painting. The beam would only cost battery.
    let inSight = true;
    const sight =
      typeof IntersectionObserver === 'function'
        ? new IntersectionObserver(([entry]) => {
            inSight = entry.isIntersecting;
          })
        : null;
    sight?.observe(element);
    const loop = (now: number) => {
      if (inSight) paint(now);
      request = requestAnimationFrame(loop);
    };
    if (still) run.draw = () => requestAnimationFrame(paint);
    else request = requestAnimationFrame(loop);
    run.draw();
    return () => {
      sight?.disconnect();
      cancelAnimationFrame(request);
      run.draw = () => {};
    };
  }, []);

  /** The project or topic under the pointer. */
  function under(event: { clientX: number; clientY: number }) {
    const box = frame.current?.getBoundingClientRect();
    if (!box) return {};
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    const finger = pointer.current !== 'mouse';
    const state = model.current;
    if (scene === 'peaks') {
      const summits = state.terrain?.summits ?? [];
      const hit = closest(
        summits.map((summit) => ({ x: summit.x, y: summit.y, radius: 0 })),
        x,
        y,
        finger ? 46 : 30,
      );
      return { project: board.projects.find((project) => project.id === summits[hit]?.id) };
    }
    const blips = [...state.blips.values()].filter((blip) => blip.targetOpacity === 1);
    const hit = closest(
      blips.map((blip) => ({
        x: blip.x,
        y: blip.y,
        radius: !wide && state.places.has(blip.project.id) ? BADGE : blip.size,
      })),
      x,
      y,
      finger ? 20 : 7,
    );
    if (hit >= 0) return { project: blips[hit].project };
    // An empty spot on the dial stands for the topic of its sector.
    if (layout.sectors.length > 0 && Math.hypot(x - cx, y - cy) < radius)
      return { topic: TOPICS[Math.floor(bearingOf(x - cx, y - cy) / 60)]?.id };
    return {};
  }

  const peaks = scene === 'peaks' && terrain ? terrain.summits.filter((summit) => summit.peak) : [];
  const sizes = SUMMIT_LABEL[width <= COMPACT ? 'compact' : 'full'];
  const labels = peaks.map((summit) => {
    const project = board.projects.find((item) => item.id === summit.id);
    const size = sizes[summit.leader ? 'leader' : 'peak'];
    const x = Math.min(width - EDGE, Math.max(EDGE, summit.x));
    // Near the edge a name gets as much room as there is on both sides of its stem.
    const widest = Math.min(size.widest, 2 * Math.min(x, width - x) - 8);
    return {
      x,
      y: summit.y - LABEL_OFFSET,
      widest,
      stem: sizes.stem,
      text: {
        width: Math.min(widest, project ? nameWidth(repositoryOf(project), size.font) : 0),
        height: size.height,
      },
      icon: size.icon,
      gap: sizes.gap,
    };
  });
  // The leader chooses its place first.
  const byPrecedence = peaks
    .map((summit, index) => ({ index, leader: summit.leader }))
    .sort((a, b) => Number(b.leader) - Number(a.leader));
  const placements = placeLabels(byPrecedence.map(({ index }) => labels[index]));
  const placementOf = (index: number) =>
    placements[byPrecedence.findIndex((item) => item.index === index)];
  const foothill: Summit | undefined =
    scene === 'peaks' && terrain
      ? terrain.summits.find((summit) => !summit.peak && summit.id === picked.id)
      : undefined;
  const hoveredDot =
    scene === 'radar' && hovered
      ? layout.dots.find((dot) => dot.project.id === hovered.id)
      : undefined;

  const ticks = wide ? TICKS.wide : TICKS.narrow;
  const polar = (distance: number, degrees: number) =>
    `${(cx + distance * Math.cos((degrees * Math.PI) / 180)).toFixed(1)} ${(cy + distance * Math.sin((degrees * Math.PI) / 180)).toFixed(1)}`;
  const tickPath = (every: (degrees: number) => boolean, length: number) => {
    let path = '';
    for (let degrees = 0; degrees < 360; degrees += 3)
      if (every(degrees))
        path += `M${polar(radius + ticks[0], degrees - 90)}L${polar(radius + length, degrees - 90)}`;
    return path;
  };
  const nameAt = radius + bezelWidth(wide) + (wide ? 28 : 13);
  const topicInFocus = TOPICS.find((item) => item.id === topic);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a pointer shortcut; cards, ranking and topic filter offer the same as buttons
    // biome-ignore lint/a11y/useKeyWithClickEvents: see above
    <div
      ref={frame}
      className={`stage ${scene === 'peaks' ? 'showsPeaks' : 'showsRadar'}`}
      onPointerDown={(event) => {
        pointer.current = event.pointerType || 'mouse';
      }}
      onPointerMove={(event) => {
        if (event.pointerType !== 'mouse') return;
        if ((event.target as Element).closest('button')) return;
        const hit = under(event);
        frame.current?.classList.toggle('canPick', Boolean(hit.project || hit.topic));
        if (hit.project?.id !== hovered?.id) props.onHover(hit.project);
      }}
      onPointerLeave={() => props.onHover(undefined)}
      onClick={(event) => {
        if ((event.target as Element).closest('button')) return;
        const hit = under(event);
        if (hit.project) props.onPick(hit.project);
        else if (hit.topic) props.onSelectTopic(hit.topic);
      }}
    >
      <canvas ref={canvas} role="img" aria-label={m.radar.chartLabel} />
      {width > 0 && (
        <svg className="bezel" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
          <path className="tick fine" d={tickPath((degrees) => degrees % 15 !== 0, ticks[1])} />
          <path
            className="tick"
            d={tickPath((degrees) => degrees % 15 === 0 && degrees % 30 !== 0, ticks[2])}
          />
          <path className="tick bold" d={tickPath((degrees) => degrees % 30 === 0, ticks[3])} />
          {layout.sectors.length === 0 ? (
            <>
              <circle
                className="arc"
                cx={cx}
                cy={cy}
                r={radius + 3}
                stroke={topicInFocus ? TOPIC_COLOR[topicInFocus.id] : undefined}
              />
              {named && topicInFocus && (
                <>
                  <path
                    id="stageTopic"
                    d={`M${polar(nameAt, -150)}A${nameAt} ${nameAt} 0 0 1 ${polar(nameAt, -30)}`}
                    fill="none"
                  />
                  <text className="sectorName" fill={TOPIC_COLOR[topicInFocus.id]}>
                    <textPath href="#stageTopic" startOffset="50%" textAnchor="middle">
                      {topicInFocus.label}
                    </textPath>
                  </text>
                </>
              )}
            </>
          ) : (
            layout.sectors.map((sector, index) => {
              const from = -90 + index * 60;
              // Names in the lower half are turned so they never read upside down.
              const lower = Math.sin(((from + 30) * Math.PI) / 180) > 0.2;
              const at = nameAt + (lower ? 12 : 0);
              return (
                <g key={sector.topic}>
                  <path
                    ref={(element) => {
                      arcs.current[index] = element;
                    }}
                    className="arc"
                    stroke={TOPIC_COLOR[sector.topic]}
                    d={`M${polar(radius + 3, from + 1.5)}A${radius + 3} ${radius + 3} 0 0 1 ${polar(radius + 3, from + 58.5)}`}
                  />
                  {named && (
                    <>
                      <path
                        id={`stageSector${index}`}
                        fill="none"
                        d={
                          lower
                            ? `M${polar(at, from + 57)}A${at} ${at} 0 0 0 ${polar(at, from + 3)}`
                            : `M${polar(at, from + 3)}A${at} ${at} 0 0 1 ${polar(at, from + 57)}`
                        }
                      />
                      <text className="sectorName" fill={TOPIC_COLOR[sector.topic]}>
                        <textPath
                          href={`#stageSector${index}`}
                          startOffset="50%"
                          textAnchor="middle"
                        >
                          {sector.label}
                        </textPath>
                      </text>
                    </>
                  )}
                </g>
              );
            })
          )}
          {layout.rings
            .filter((ring) => ring.value > 0)
            .map((ring) => (
              <text key={ring.value} className="scale" x={cx + 7} y={cy - ring.radius + 15}>
                {scaleLabel(ring.value, board.metric)}
              </text>
            ))}
        </svg>
      )}

      {props.children}

      <div className="leaderCards">
        {cards.map((card, index) => {
          const project = leaders.find((item) => item.id === card.id);
          if (!project) return null;
          return (
            <button
              type="button"
              key={card.id}
              className={card.id === picked.id ? 'leaderCard chosen' : 'leaderCard'}
              style={
                {
                  '--c': topicColor(project),
                  '--place': index,
                  left: card.x,
                  top: card.y - CARD_HEIGHT / 2,
                } as CSSProperties
              }
              onClick={() => props.onPick(project)}
              onMouseEnter={() => props.onHover(project)}
              onMouseLeave={() => props.onHover(undefined)}
            >
              <em className="mono">{leaders.indexOf(project) + 1}</em>
              <Avatar project={project} />
              <span>
                <strong>{repositoryOf(project)}</strong>
                <b className="mono">{formatMetric(project, board.metric, i18n)}</b>
              </span>
            </button>
          );
        })}
      </div>

      <div className="summits">
        {peaks.slice(0, PEAKS).map((summit, index) => {
          const project = board.projects.find((item) => item.id === summit.id);
          if (!project) return null;
          return (
            <button
              type="button"
              key={summit.id}
              className={`summit${summit.leader ? ' leader' : ''}${summit.id === picked.id ? ' chosen' : ''}`}
              style={
                {
                  '--lift': `${placementOf(index).lift}px`,
                  '--place': Math.abs(index - (peaks.length - 1) / 2),
                  '--widest': `${placementOf(index).width ?? labels[index].widest}px`,
                  left: labels[index].x,
                  top: labels[index].y,
                } as CSSProperties
              }
              onClick={() => props.onPick(project)}
              onMouseEnter={() => props.onHover(project)}
              onMouseLeave={() => props.onHover(undefined)}
            >
              <Avatar project={project} />
              <strong>{repositoryOf(project)}</strong>
              <b className="mono">{formatMetric(project, board.metric, i18n)}</b>
              <i />
            </button>
          );
        })}
        {foothill && (
          <div
            className="stageNote"
            style={{
              left: Math.min(width - 70, Math.max(70, foothill.x)),
              top: foothill.y - 22,
            }}
          >
            <strong>{repositoryOf(picked)}</strong>
            <span className="mono">{formatMetric(picked, board.metric, i18n)}</span>
          </div>
        )}
      </div>

      {hoveredDot && hovered && !cards.some((card) => card.id === hovered.id) && (
        <div
          className="stageNote"
          style={{
            left: Math.min(width - 120, Math.max(120, cx + hoveredDot.x)),
            top: cy + hoveredDot.y - hoveredDot.radius - 12,
          }}
        >
          <strong>{repositoryOf(hovered)}</strong>
          <span>
            {ownerOf(hovered)} · <b className="mono">{formatMetric(hovered, board.metric, i18n)}</b>
          </span>
        </div>
      )}
    </div>
  );
}
