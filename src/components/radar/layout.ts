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
const CALLOUT_HEIGHT = 42;
/** Room around the disc for the topic names. */
const RIM = 30;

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

export interface Callout {
  project: MeasuredProject;
  /** The box that holds the label. */
  box: { x: number; y: number; width: number; height: number };
  /** Leader line from the dot to the box, as SVG path data. */
  leader: string;
  /** The repository name, shortened to fit the box. */
  text: string;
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
  callouts: Callout[];
}

export function layoutRadar(
  projects: readonly MeasuredProject[],
  metric: Metric,
  width: number,
  topic: TopicId | '' = '',
): RadarLayout {
  const compact = width < 620;
  // Wide charts, as in the expanded view, get more height to use the room.
  const height =
    width < 480 ? width : compact ? 430 : Math.round(Math.min(720, Math.max(500, width * 0.5)));
  const centerX = width / 2;
  const centerY = height / 2;
  // Narrow charts have no callouts beside the disc, so it can use the full width.
  const outerRadius = Math.min(compact ? centerX - RIM : centerX * 0.86, centerY - RIM);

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
    callouts: placeCallouts(dots, { width, height, centerX, outerRadius, compact }),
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

/** Label the leading dots at the left and right edge, where they cover the fewest dots. */
function placeCallouts(
  dots: readonly Dot[],
  chart: { width: number; height: number; centerX: number; outerRadius: number; compact: boolean },
): Callout[] {
  const { width, height, centerX, outerRadius, compact } = chart;
  // On a phone the leaderboard follows right below; labels would cover the disc.
  const count = compact ? 0 : width < 700 ? 4 : 6;
  // Beside the disc, clear of the topic names on its rim where there is room.
  const beside = centerX - outerRadius - RIM - 8;
  const boxWidth = Math.max(104, Math.min(140, beside));
  const maxCharacters = Math.floor((boxWidth - 18) / 7.6);
  const callouts: Callout[] = [];
  const taken: { side: number; y: number }[] = [];

  for (const dot of dots.slice(0, count)) {
    const side = dot.x < centerX ? -1 : 1;
    const left = side < 0 ? 8 : width - boxWidth - 8;

    let middle: number | undefined;
    let lowestCost = Number.POSITIVE_INFINITY;
    for (let y = 34; y < height - 30; y += 4) {
      if (taken.some((other) => other.side === side && Math.abs(other.y - y) < CALLOUT_HEIGHT + 8))
        continue;
      const coversDot = dots.some(
        (other) =>
          other.x + other.radius + 5 > left &&
          other.x - other.radius - 5 < left + boxWidth &&
          Math.abs(other.y - y) < other.radius + CALLOUT_HEIGHT / 2 + 3,
      );
      if (coversDot) continue;
      const cost = Math.abs(y - dot.y);
      if (cost < lowestCost) {
        lowestCost = cost;
        middle = y;
      }
    }
    if (middle === undefined) continue;
    taken.push({ side, y: middle });

    const edge = side < 0 ? left + boxWidth : left;
    const name = dot.project.name.split('/')[1];
    callouts.push({
      project: dot.project,
      box: { x: left, y: middle - CALLOUT_HEIGHT / 2, width: boxWidth, height: CALLOUT_HEIGHT },
      leader: `M${dot.x} ${dot.y} L${edge - side * 10} ${middle} H${edge}`,
      text: name.length > maxCharacters ? `${name.slice(0, maxCharacters - 1)}…` : name,
    });
  }
  return callouts;
}
