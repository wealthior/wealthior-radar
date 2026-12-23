import { type PointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import type { MeasuredProject } from '../../domain/metrics';
import { repositoryOf } from '../../domain/project';
import type { Metric } from '../../domain/ranking';
import type { TopicId } from '../../domain/topics';
import { type I18n, useI18n } from '../../i18n';
import { formatMetric } from '../metricText';
import { Avatar } from '../ui/Avatar';
import { type DiscLayout, layoutDisc, type Ring } from './layout';
import {
  type Camera,
  type Column,
  columnAt,
  columnsFor,
  FLATTENING,
  type Footprint,
  footprints,
  project,
} from './scene';

interface RadarSceneProps {
  projects: readonly MeasuredProject[];
  metric: Metric;
  topic: TopicId | '';
  /** The project to highlight. */
  focus: MeasuredProject | undefined;
  /** Height of the screen that is taken by what surrounds the radar. */
  reserved: number;
  onSelect: (project: MeasuredProject) => void;
  onHover: (project: MeasuredProject | undefined) => void;
  onSelectTopic: (topic: TopicId) => void;
}

const TAU = Math.PI * 2;
/** Thickness of the disc on screen. */
const SLAB = 16;
/** One turn of the sweep, in milliseconds. */
const SWEEP = 11_000;
/** Width of the sweep's trail, in radians. */
const TRAIL = 0.9;
/** Direction on screen along which the scale is written: front left. */
const SCALE_AT = 2.25;
/** Where on the screen the leader is turned to: front, a little right of the middle. */
const FRONT = Math.PI / 2 - 0.45;

type Rgb = readonly [number, number, number];
interface Palette {
  top: string;
  band: string;
  wall: string;
  wallActive: string;
  wedge: string;
  beam: Rgb;
  body: readonly [string, string];
  bodyHot: readonly [string, string];
  cap: Rgb;
  capHot: Rgb;
  capLoss: Rgb;
  scale: string;
  shadow: string;
}

/** The disc is white in the light theme and dark in the dark one; the stage stays ultramarine. */
const PALETTES: Record<'light' | 'dark', Palette> = {
  light: {
    top: '#ffffff',
    band: '#e3e8f2',
    wall: '#b9c3e0',
    wallActive: '#0b1020',
    wedge: 'rgba(35, 64, 232, 0.13)',
    beam: [35, 64, 232],
    body: ['#2c3a78', '#0b1020'],
    bodyHot: ['#3a55f2', '#1a31c4'],
    cap: [140, 155, 255],
    capHot: [255, 255, 255],
    capLoss: [179, 38, 30],
    scale: '#4a5269',
    shadow: 'rgba(11, 16, 32, 0.16)',
  },
  dark: {
    top: '#04050a',
    band: '#0a0f24',
    wall: '#141c40',
    wallActive: '#f4f6fa',
    wedge: 'rgba(58, 85, 242, 0.34)',
    beam: [58, 85, 242],
    body: ['#ffffff', '#a9b5e4'],
    bodyHot: ['#8c9bff', '#3a55f2'],
    cap: [238, 241, 248],
    capHot: [140, 155, 255],
    capLoss: [255, 157, 142],
    scale: '#a1a9bb',
    shadow: 'rgba(0, 0, 0, 0.5)',
  },
};

const mix = (from: Rgb, to: Rgb, amount: number) =>
  `rgb(${from.map((channel, index) => Math.round(channel + (to[index] - channel) * amount)).join(' ')})`;
const easeOut = (progress: number) => 1 - (1 - Math.min(1, Math.max(0, progress))) ** 3;
/** The smallest positive angle from one direction to another. */
const turn = (angle: number) => ((angle % TAU) + TAU) % TAU;

/** `1200` becomes `1.2k`, so the scale stays readable on the rings. */
function scaleLabel(ring: Ring, metric: Metric, { m }: I18n): string {
  // Only a change can be none; a total at the centre is simply zero.
  if (ring.value === 0)
    return metric === 'starDelta' || metric === 'growthPercent' ? m.radar.centre : '0';
  const amount = ring.value >= 1000 ? `${ring.value / 1000}k` : String(ring.value);
  if (metric === 'growthPercent') return `+${amount}%`;
  return metric === 'starDelta' ? `+${amount}` : amount;
}

/** Everything the drawing loop reads. Kept in a ref so the loop never restarts. */
interface Model {
  width: number;
  height: number;
  disc: DiscLayout;
  columns: Column[];
  labels: string[];
  focusId: number | undefined;
  /** The projects that carry a flag; their columns are picked out in colour. */
  flaggedIds: ReadonlySet<number>;
  /** Time the current set of columns appeared, for the rise. */
  since: number;
  /** Rotation added by dragging. */
  turned: number;
  /** Horizontal position of the pointer, from -1 to 1, for a slight turn towards it. */
  lean: number;
  yaw: number;
  ordered: Footprint[];
  camera: Camera;
}

/**
 * The radar as an object: a disc on the stage with a column for every
 * project. The taller the column, the larger the value. It turns to the
 * pointer, can be dragged around, and the sweep lights the columns it passes.
 */
export function RadarScene(props: RadarSceneProps) {
  const { projects, metric, topic, focus, onHover, onSelect } = props;
  const i18n = useI18n();
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(720);
  /** Height the stage gives the scene, which can be more than the scene asks for. */
  const [given, setGiven] = useState(0);
  const [screen, setScreen] = useState(() => window.innerHeight);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) setWidth(Math.round(entry.contentRect.width));
      setGiven(Math.round(entry.contentRect.height));
      setScreen(window.innerHeight);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const compact = width < 620;
  const wanted = compact
    ? Math.round(width * 0.8)
    : Math.round(Math.max(430, Math.min(640, width * 0.74, screen - props.reserved)));
  // Beside a tall column of text the stage is higher than that; the scene then fills it.
  const height = Math.max(wanted, Math.min(given, screen - props.reserved));
  const radius = Math.max(
    90,
    Math.min(
      width / 2 - (compact ? 54 : 84),
      (height - (compact ? 170 : 112)) / (compact ? 2 * FLATTENING : 1.26),
    ),
  );
  const disc = useMemo(
    () => layoutDisc(projects, metric, radius, topic),
    [projects, metric, radius, topic],
  );
  const describe = (item: MeasuredProject) => formatMetric(item, metric, i18n);
  // The first three carry a flag. On a phone only the leader does.
  const flagged = disc.dots.slice(0, compact ? 1 : 3).map((dot) => dot.project);
  const hovered =
    focus && !flagged.some((item) => item.id === focus.id)
      ? disc.dots.find((dot) => dot.project.id === focus.id)?.project
      : undefined;

  const model = useRef<Model | undefined>(undefined);
  // The rise restarts when the set of columns changes, not when the window is resized.
  const appearance = `${topic}|${metric}|${projects.length}`;
  const lastAppearance = useRef('');
  const previous = model.current;
  model.current = {
    width,
    height,
    disc,
    columns: columnsFor(disc.dots, radius),
    labels: disc.rings.map((ring) => scaleLabel(ring, metric, i18n)),
    focusId: focus?.id,
    flaggedIds: new Set(flagged.map((item) => item.id)),
    since: previous && lastAppearance.current === appearance ? previous.since : performance.now(),
    turned: previous?.turned ?? 0,
    lean: previous?.lean ?? 0,
    yaw: previous?.yaw ?? Number.NaN,
    ordered: previous?.ordered ?? [],
    camera: previous?.camera ?? { centerX: 0, centerY: 0, yaw: 0 },
  };
  lastAppearance.current = appearance;

  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    const element = host.current;
    if (!context || !element) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    const draw = (now: number) => {
      if (model.current) paint(context, element, model.current, now, still);
      if (!still) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    // Without motion there is no loop; redraw when something changes instead.
    const redraw = still ? setInterval(() => draw(performance.now()), 250) : undefined;
    return () => {
      cancelAnimationFrame(frame);
      clearInterval(redraw);
    };
  }, []);

  const drag = useRef<{ x: number; turned: number; moved: boolean } | undefined>(undefined);
  const under = (event: PointerEvent) => {
    const current = model.current;
    const bounds = host.current?.getBoundingClientRect();
    if (!current || !bounds) return undefined;
    return columnAt(current.ordered, event.clientX - bounds.left, event.clientY - bounds.top);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = model.current;
    if (!current) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    current.lean = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
    if (drag.current) {
      const distance = event.clientX - drag.current.x;
      if (Math.abs(distance) > 4) drag.current.moved = true;
      if (drag.current.moved) current.turned = drag.current.turned + distance * 0.008;
      return;
    }
    // Flags and topic names handle the pointer themselves.
    if (event.target !== canvas.current) return;
    const hit = under(event)?.column.dot.project;
    event.currentTarget.style.cursor = hit ? 'pointer' : 'grab';
    if (hit?.id !== focus?.id || !hit) onHover(hit);
  };

  return (
    <div
      ref={host}
      className="scope"
      style={{ minHeight: wanted }}
      onPointerMove={onPointerMove}
      onPointerDown={(event) => {
        if (event.target !== canvas.current) return;
        drag.current = { x: event.clientX, turned: model.current?.turned ?? 0, moved: false };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerUp={(event) => {
        const wasDrag = drag.current?.moved;
        const started = drag.current !== undefined;
        drag.current = undefined;
        if (!started || wasDrag) return;
        const hit = under(event)?.column.dot.project;
        if (hit) onSelect(hit);
      }}
      onPointerLeave={() => {
        if (model.current) model.current.lean = 0;
        if (!drag.current) onHover(undefined);
      }}
    >
      <canvas ref={canvas} role="img" aria-label={i18n.m.radar.chartLabel} />

      {disc.sectors.map((sector) => (
        <button
          type="button"
          key={sector.topic}
          className="rimName"
          data-sector={sector.topic}
          aria-label={i18n.m.radar.showTopic(sector.label)}
          onClick={() => props.onSelectTopic(sector.topic)}
        >
          {sector.label}
        </button>
      ))}

      {/*
        The leaders carry a flag, which is also their keyboard path. Every
        project is a row in the results table as well.
      */}
      {[...flagged, ...(hovered ? [hovered] : [])].map((item, rank) => (
        <button
          type="button"
          key={item.id}
          className={`flag${rank === 0 ? ' lead' : ''}${item.id === focus?.id ? ' active' : ''}`}
          data-flag={item.id}
          onClick={() => onSelect(item)}
          onPointerEnter={() => onHover(item)}
          onFocus={() => onHover(item)}
        >
          <Avatar project={item} />
          <span>
            <strong>{repositoryOf(item)}</strong>
            <b>{describe(item)}</b>
          </span>
        </button>
      ))}
    </div>
  );
}

function ellipse(context: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  context.beginPath();
  context.ellipse(x, y, radius, radius * FLATTENING, 0, 0, TAU);
}

/** The outline of a slice of the disc between two directions, as seen on screen. */
function slice(
  context: CanvasRenderingContext2D,
  camera: Camera,
  radius: number,
  from: number,
  to: number,
) {
  context.beginPath();
  context.moveTo(camera.centerX, camera.centerY);
  context.ellipse(
    camera.centerX,
    camera.centerY,
    radius,
    radius * FLATTENING,
    0,
    from + camera.yaw,
    to + camera.yaw,
  );
  context.closePath();
}

/** The part of the disc's wall that faces the viewer, between two directions on screen. */
function wall(
  context: CanvasRenderingContext2D,
  camera: Camera,
  radius: number,
  from: number,
  to: number,
) {
  const start = Math.max(0, from);
  const end = Math.min(Math.PI, to);
  if (end <= start) return;
  context.beginPath();
  context.ellipse(camera.centerX, camera.centerY, radius, radius * FLATTENING, 0, start, end);
  context.ellipse(
    camera.centerX,
    camera.centerY + SLAB,
    radius,
    radius * FLATTENING,
    0,
    end,
    start,
    true,
  );
  context.closePath();
  context.fill();
}

function paint(
  context: CanvasRenderingContext2D,
  host: HTMLElement,
  model: Model,
  now: number,
  still: boolean,
) {
  const { width, height, disc, columns } = model;
  const R = disc.radius;
  const palette = PALETTES[document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'];
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const target = context.canvas;
  if (target.width !== width * ratio || target.height !== height * ratio) {
    target.width = width * ratio;
    target.height = height * ratio;
    target.style.width = `${width}px`;
    target.style.height = `${height}px`;
  }
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);

  // The leader is turned to the front. From there the disc sways a little
  // and leans towards the pointer.
  const leader = disc.dots[0];
  const home = leader ? FRONT - Math.atan2(leader.y, leader.x) : 0;
  const sway = still ? 0 : Math.sin(now / 5200) * 0.07;
  const wanted = home + model.turned + sway + model.lean * 0.09;
  model.yaw = Number.isNaN(model.yaw) || still ? wanted : model.yaw + (wanted - model.yaw) * 0.08;
  const camera: Camera = {
    centerX: width / 2,
    // A little below the middle: columns and flags need the room above.
    centerY:
      width < 620
        ? R * FLATTENING + 104
        : Math.min(height - R * FLATTENING - SLAB - 46, Math.max(height * 0.57, R * 0.9)),
    yaw: model.yaw,
  };
  model.camera = camera;
  const focused = disc.dots.find((dot) => dot.project.id === model.focusId) ?? leader;
  const active = focused ? disc.sectors[focused.sector] : undefined;

  // Shadow of the disc on the stage.
  context.fillStyle = 'rgba(4, 5, 10, 0.22)';
  ellipse(context, camera.centerX + 10, camera.centerY + SLAB + 16, R * 1.02);
  context.fill();

  // The wall, with the part of the active topic picked out.
  context.fillStyle = palette.wall;
  wall(context, camera, R, 0, Math.PI);
  if (active) {
    context.fillStyle = palette.wallActive;
    const from = turn(active.from + camera.yaw);
    const to = from + (active.to - active.from);
    wall(context, camera, R, from, to);
    wall(context, camera, R, from - TAU, to - TAU);
  }

  // The top: bands of two tones mark the scale.
  context.fillStyle = palette.top;
  ellipse(context, camera.centerX, camera.centerY, R);
  context.fill();
  [...disc.rings].reverse().forEach((ring, index) => {
    context.fillStyle = index % 2 === 0 ? palette.band : palette.top;
    ellipse(context, camera.centerX, camera.centerY, ring.radius);
    context.fill();
  });
  if (active) {
    context.fillStyle = palette.wedge;
    slice(context, camera, R, active.from, active.to);
    context.fill();
  }

  // The sweep and its fading trail.
  const beam = still ? -1 : turn((now / SWEEP) * TAU);
  if (beam >= 0) {
    const steps = 7;
    for (let step = 0; step < steps; step++) {
      const [red, green, blue] = palette.beam;
      context.fillStyle = `rgba(${red}, ${green}, ${blue}, ${0.035 + 0.03 * step})`;
      slice(context, camera, R, beam - TRAIL * (1 - step / steps), beam);
      context.fill();
    }
  }

  // Columns, the farthest first.
  const total = Math.max(1, columns.length);
  const age = now - model.since;
  const ordered = footprints(columns, camera, (_, rank) =>
    still ? 1 : easeOut((age - ((total - rank) / total) * 520) / 760),
  );
  model.ordered = ordered;
  for (const print of ordered) {
    const { dot } = print.column;
    const r = dot.radius;
    const hot = dot.project.id === model.focusId;
    const flagged = model.flaggedIds.has(dot.project.id);
    context.fillStyle = palette.shadow;
    ellipse(context, print.baseX + r * 1.1, print.baseY + r * 0.3, r * 1.5);
    context.fill();

    const tones = hot || flagged ? palette.bodyHot : palette.body;
    const shade = context.createLinearGradient(print.baseX - r, 0, print.baseX + r, 0);
    shade.addColorStop(0, tones[0]);
    shade.addColorStop(1, tones[1]);
    context.fillStyle = shade;
    context.beginPath();
    context.moveTo(print.baseX - r, print.topY);
    context.lineTo(print.baseX - r, print.baseY);
    context.ellipse(print.baseX, print.baseY, r, r * FLATTENING, 0, Math.PI, 0, true);
    context.lineTo(print.baseX + r, print.topY);
    context.closePath();
    context.fill();

    // The sweep lights a cap as it passes, and the light fades behind it.
    const behind = beam < 0 ? TAU : turn(beam - Math.atan2(dot.y, dot.x));
    const lit = hot ? 1 : behind < TRAIL ? 1 - behind / TRAIL : 0;
    context.fillStyle = mix(dot.loss ? palette.capLoss : palette.cap, palette.capHot, lit);
    ellipse(context, print.baseX, print.topY, r);
    context.fill();
  }

  // The scale, written over the columns so they cannot hide it.
  context.font = '500 12.5px "JetBrains Mono", ui-monospace, monospace';
  context.textBaseline = 'middle';
  context.lineJoin = 'round';
  context.lineWidth = 5;
  context.textAlign = 'center';
  disc.rings.forEach((ring, index) => {
    // Along the front left of the disc, whichever way it is turned.
    const x = camera.centerX + ring.radius * Math.cos(SCALE_AT);
    const y = camera.centerY + ring.radius * FLATTENING * Math.sin(SCALE_AT) - 9;
    context.strokeStyle = palette.top;
    context.strokeText(model.labels[index], x, y);
    context.fillStyle = palette.scale;
    context.fillText(model.labels[index], x, y);
  });

  place(host, model, camera);
}

/** Move the topic names and flags to where their part of the scene is now. */
function place(host: HTMLElement, model: Model, camera: Camera) {
  const { disc } = model;
  for (const element of host.querySelectorAll<HTMLElement>('[data-sector]')) {
    const sector = disc.sectors.find((item) => item.topic === element.dataset.sector);
    if (!sector) continue;
    const middle = (sector.from + sector.to) / 2;
    const reach = disc.radius + 40;
    const at = project(camera, reach * Math.cos(middle), reach * Math.sin(middle));
    // In front the name sits below the wall, behind it sits above the rim.
    const front = at.depth > 0;
    // Names at the sides are held inside the frame.
    const half = element.offsetWidth / 2;
    element.style.left = `${Math.min(model.width - half - 2, Math.max(half + 2, at.x))}px`;
    element.style.top = `${at.y + (front ? SLAB + 6 : -4)}px`;
    element.dataset.front = String(front);
  }

  const taken: { left: number; right: number; top: number; bottom: number }[] = [];
  const flags = [...host.querySelectorAll<HTMLElement>('[data-flag]')];
  const prints = flags
    .map((element) => ({
      element,
      print: model.ordered.find(
        (item) => String(item.column.dot.project.id) === element.dataset.flag,
      ),
    }))
    // The nearest flag is placed first and keeps its spot; others move up.
    .sort((a, b) => (b.print?.depth ?? 0) - (a.print?.depth ?? 0));
  for (const { element, print } of prints) {
    if (!print) continue;
    const half = element.offsetWidth / 2;
    const tall = element.offsetHeight;
    const x = Math.min(model.width - half - 4, Math.max(half + 4, print.baseX));
    let bottom = print.topY - print.column.dot.radius * FLATTENING - 12;
    for (let attempt = 0; attempt < 6; attempt++) {
      const clash = taken.find(
        (box) =>
          x - half < box.right &&
          x + half > box.left &&
          bottom - tall < box.bottom &&
          bottom > box.top,
      );
      if (!clash) break;
      bottom = clash.top - 8;
    }
    bottom = Math.max(tall + 4, bottom);
    taken.push({ left: x - half, right: x + half, top: bottom - tall, bottom });
    element.style.left = `${x}px`;
    element.style.top = `${bottom}px`;
    // The pointer of the flag stays on its column when the flag is held inside the frame.
    element.style.setProperty('--stem', `${print.baseX - x}px`);
  }
}
