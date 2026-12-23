import type { MeasuredProject } from '../../domain/metrics';
import type { Metric } from '../../domain/ranking';
import { TOPICS, type TopicId, topicIndex } from '../../domain/topics';

/**
 * Where each project stands on the disc of the radar, kept apart from
 * drawing so it can be tested.
 *
 * Distance from the centre shows the metric on a logarithmic scale, the
 * sector shows the topic and the size the total stars. The angle within a
 * sector carries no meaning: it is derived from the repository ID, so a
 * project keeps its place between visits, and nudged until projects stop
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

export interface Dot {
  project: MeasuredProject;
  /** Position on the disc, relative to its centre. */
  x: number;
  y: number;
  radius: number;
  /** The value as a share of the largest one, from 0 to 1. */
  share: number;
  /** Index of the sector the dot sits in. */
  sector: number;
  /** Whether the value is a loss, for example more unstars than stars. */
  loss: boolean;
}

export interface Ring {
  /** The value this ring stands for. Zero is the inner ring. */
  value: number;
  radius: number;
}

export interface Sector {
  topic: TopicId;
  label: string;
  /** Start and end angle in radians, clockwise from three o'clock. */
  from: number;
  to: number;
}

export interface DiscLayout {
  radius: number;
  /** Empty when every project belongs to one topic and the whole disc is used. */
  sectors: Sector[];
  /** Scale rings at zero and at round values up to the largest. */
  rings: Ring[];
  /** Largest values first. */
  dots: Dot[];
}

export function layoutDisc(
  projects: readonly MeasuredProject[],
  metric: Metric,
  radius: number,
  topic: TopicId | '' = '',
): DiscLayout {
  const value = (project: MeasuredProject) => project[metric] ?? 0;
  const plotted = projects
    .filter((project) => project[metric] !== null)
    .sort((a, b) => value(b) - value(a) || a.id - b.id);
  const largestValue = Math.max(1, ...plotted.map(value));
  const mostStars = Math.max(1, ...plotted.map((project) => project.stars));
  const shareOf = (amount: number) => Math.log1p(Math.max(0, amount)) / Math.log1p(largestValue);
  const distanceFor = (amount: number) => radius * (INNER_RING + VALUE_BAND * shareOf(amount));
  // Sizes follow the disc, so a small disc on a phone is not crowded.
  const scale = Math.max(0.95, Math.min(1.15, radius / 170));

  const singleTopic = Boolean(topic) || new Set(plotted.map((p) => p.topics[0])).size <= 1;
  const sectorAngle = singleTopic ? TAU : TAU / TOPICS.length;
  const sectorOf = (project: MeasuredProject) =>
    singleTopic ? 0 : topicIndex(topic || project.topics[0]);

  const dots: Dot[] = [];
  for (const project of plotted) {
    const distance = distanceFor(value(project));
    const size = (3.4 + 7.2 * Math.sqrt(project.stars / mostStars)) * scale;
    const sector = sectorOf(project);
    const sectorStart = sector * sectorAngle + TOP;

    let best = { x: 0, y: 0, clearance: Number.NEGATIVE_INFINITY };
    for (let attempt = 0; attempt < PLACEMENT_ATTEMPTS; attempt++) {
      const fraction = (project.id * GOLDEN_RATIO_FRACTION + attempt * 0.381966) % 1;
      const angle = sectorStart + sectorAngle * (0.07 + 0.86 * fraction);
      const x = distance * Math.cos(angle);
      const y = distance * Math.sin(angle);
      const clearance = Math.min(
        ...dots.map((other) => Math.hypot(x - other.x, y - other.y) - other.radius - size),
      );
      if (clearance > best.clearance) best = { x, y, clearance };
      if (clearance > 2) break;
    }
    dots.push({
      project,
      x: best.x,
      y: best.y,
      radius: size,
      share: Math.max(0, value(project)) / largestValue,
      sector,
      loss: value(project) < 0,
    });
  }

  return {
    radius,
    sectors: singleTopic
      ? []
      : TOPICS.map((item, index) => ({
          topic: item.id,
          label: item.label,
          from: index * sectorAngle + TOP,
          to: (index + 1) * sectorAngle + TOP,
        })),
    rings: scaleRings(largestValue, distanceFor, radius),
    dots,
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
  radius: number,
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
    const ringRadius = distanceFor(amount);
    const previous = rings[rings.length - 1];
    if (ringRadius - previous.radius >= radius * 0.12)
      rings.push({ value: amount, radius: ringRadius });
  }
  return rings;
}
