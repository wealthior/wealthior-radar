import type { MeasuredProject } from '../../domain/metrics';
import type { Metric } from '../../domain/ranking';
import { TOPICS, type TopicId, topicIndex } from '../../domain/topics';

/**
 * Geometry of the radar chart, kept apart from rendering so it can be tested.
 *
 * Distance from the centre shows the metric on a logarithmic scale, the
 * sector shows the topic and the dot size the total stars. The angle within
 * a sector carries no meaning: it is derived from the repository ID, so a
 * project keeps its place between visits, and nudged until dots stop
 * overlapping.
 */

const TAU = 2 * Math.PI;
const TOP = -Math.PI / 2;
const GOLDEN_RATIO_FRACTION = 0.61803398875;
const PLACEMENT_ATTEMPTS = 36;
/** Share of the radius reserved for values of zero and below. */
const INNER_RING = 0.19;
/** Share of the radius the largest value reaches. */
const VALUE_BAND = 0.75;
/** Room around the disc for the topic arcs and names. */
const RIM = 46;
/** Radius of the marker that replaces the dot of a project with a name plate. */
export const MARKER_RADIUS = 14;
export const PLATE = { width: 184, height: 52, gap: 6 };

export interface Dot {
  project: MeasuredProject;
  x: number;
  y: number;
  radius: number;
  /** Index of the sector the dot sits in. */
  sector: number;
  /** Whether the value is a loss, for example more unstars than stars. */
  loss: boolean;
}

export interface Plate {
  project: MeasuredProject;
  /** The edge of the plate that faces its dot. */
  anchorX: number;
  top: number;
  /** Which side of its dot the plate sits on. */
  side: 'left' | 'right';
}

export interface Ring {
  /** The value this ring stands for. Zero is the inner ring. */
  value: number;
  radius: number;
}

export interface Sector {
  topic: TopicId;
  label: string;
  /** Start and end angle in radians, clockwise from three o'clock as in SVG. */
  from: number;
  to: number;
}

export interface RadarLayout {
  width: number;
  height: number;
  centerX: number;
  centerY: number;
  outerRadius: number;
  compact: boolean;
  /** Empty when every dot belongs to one topic and the whole disc is used. */
  sectors: Sector[];
  /** Scale rings at zero and at powers of ten up to the largest value. */
  rings: Ring[];
  /** Largest values first. Draw in reverse so the leaders end up on top. */
  dots: Dot[];
  /** Name plates of the leading projects, in the order of the ranking. */
  plates: Plate[];
}

export function layoutRadar(
  projects: readonly MeasuredProject[],
  metric: Metric,
  width: number,
  topic: TopicId | '' = '',
  /** Height the chart may use, so the disc fits the screen it is shown on. */
  available = Number.POSITIVE_INFINITY,
): RadarLayout {
  const compact = width < 620;
  const height =
    width < 480 ? width : Math.round(Math.max(420, Math.min(760, width * 0.86, available)));
  const centerX = width / 2;
  const centerY = height / 2;
  const outerRadius = Math.min(centerX - RIM, centerY - RIM);

  const value = (project: MeasuredProject) => project[metric] ?? 0;
  const plotted = projects
    .filter((project) => project[metric] !== null)
    .sort((a, b) => value(b) - value(a) || a.id - b.id);
  const largestValue = Math.max(1, ...plotted.map(value));
  const mostStars = Math.max(1, ...plotted.map((project) => project.stars));
  const distanceFor = (amount: number) =>
    outerRadius *
    (INNER_RING + (VALUE_BAND * Math.log1p(Math.max(0, amount))) / Math.log1p(largestValue));

  const singleTopic = Boolean(topic) || new Set(plotted.map((p) => p.topics[0])).size <= 1;
  const sectorAngle = singleTopic ? TAU : TAU / TOPICS.length;
  const sectorOf = (project: MeasuredProject) =>
    singleTopic ? 0 : topicIndex(topic || project.topics[0]);

  const dots: Dot[] = [];
  for (const project of plotted) {
    const distance = distanceFor(value(project));
    const radius = (3.4 + 6.6 * Math.sqrt(project.stars / mostStars)) * (compact ? 0.82 : 1);
    const sector = sectorOf(project);
    const sectorStart = sector * sectorAngle + TOP;

    let best = { x: 0, y: 0, clearance: Number.NEGATIVE_INFINITY };
    for (let attempt = 0; attempt < PLACEMENT_ATTEMPTS; attempt++) {
      const fraction = (project.id * GOLDEN_RATIO_FRACTION + attempt * 0.381966) % 1;
      const angle = sectorStart + sectorAngle * (0.07 + 0.86 * fraction);
      const x = centerX + distance * Math.cos(angle);
      const y = centerY + distance * Math.sin(angle);
      const clearance = Math.min(
        ...dots.map((other) => Math.hypot(x - other.x, y - other.y) - other.radius - radius),
      );
      if (clearance > best.clearance) best = { x, y, clearance };
      if (clearance > 2) break;
    }
    dots.push({ project, x: best.x, y: best.y, radius, sector, loss: value(project) < 0 });
  }

  return {
    width,
    height,
    centerX,
    centerY,
    outerRadius,
    compact,
    sectors: singleTopic
      ? []
      : TOPICS.map((item, index) => ({
          topic: item.id,
          label: item.label,
          from: index * sectorAngle + TOP,
          to: (index + 1) * sectorAngle + TOP,
        })),
    rings: scaleRings(largestValue, distanceFor, outerRadius),
    dots,
    plates: placePlates(dots, { width, height, centerX, compact }),
  };
}

/**
 * Rings at zero and at round values up to the largest: powers of ten where
 * the values span them, steps of 1, 2 and 5 where they do not. Rings too
 * close to the one before are left out.
 */
function scaleRings(
  largestValue: number,
  distanceFor: (amount: number) => number,
  outerRadius: number,
): Ring[] {
  const candidates: number[] = [];
  for (let decade = 1; decade <= largestValue; decade *= 10) {
    for (const step of largestValue < 100 ? [1, 2, 5] : [1]) {
      if (decade * step <= largestValue && decade * step > 1) candidates.push(decade * step);
    }
  }
  if (candidates.length === 0 && largestValue >= 1) candidates.push(1);

  const rings: Ring[] = [{ value: 0, radius: distanceFor(0) }];
  for (const amount of candidates) {
    const radius = distanceFor(amount);
    const previous = rings[rings.length - 1];
    if (radius - previous.radius >= outerRadius * 0.12) rings.push({ value: amount, radius });
  }
  return rings;
}

/**
 * Name plates for the leading projects, each right beside its dot. Plates on
 * the same side are moved apart vertically until none covers another.
 */
function placePlates(
  dots: readonly Dot[],
  chart: { width: number; height: number; centerX: number; compact: boolean },
): Plate[] {
  const { width, height, centerX, compact } = chart;
  // On a phone the ranking follows right below; plates would cover the disc.
  // A low disc has room for the first three only.
  const count = compact ? 0 : height < 540 ? 3 : width < 700 ? 4 : 6;
  const reach = MARKER_RADIUS + 8 + PLATE.width;

  const leading = dots.slice(0, count).map((dot, rank) => {
    let side: Plate['side'] = dot.x >= centerX ? 'right' : 'left';
    if (side === 'right' && dot.x + reach > width) side = 'left';
    if (side === 'left' && dot.x - reach < 0) side = 'right';
    return { dot, rank, side, top: 0 };
  });

  for (const side of ['left', 'right'] as const) {
    const column = leading.filter((item) => item.side === side).sort((a, b) => a.dot.y - b.dot.y);
    let floor = 4;
    for (const item of column) {
      item.top = Math.max(item.dot.y - PLATE.height / 2, floor);
      floor = item.top + PLATE.height + PLATE.gap;
    }
    // A column that ran past the lower edge is pushed back up from the bottom.
    let ceiling = height - PLATE.height - 4;
    for (const item of column.reverse()) {
      item.top = Math.min(item.top, ceiling);
      ceiling = item.top - PLATE.height - PLATE.gap;
    }
  }

  return leading
    .sort((a, b) => a.rank - b.rank)
    .map(({ dot, side, top }) => ({
      project: dot.project,
      anchorX: dot.x + (side === 'right' ? 1 : -1) * (MARKER_RADIUS + 8),
      top,
      side,
    }));
}
