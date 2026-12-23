import type { MeasuredProject } from '../../domain/metrics';
import type { Metric } from '../../domain/ranking';
import { TOPICS, type TopicId, topicColor, topicIndex } from '../../domain/topics';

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
const GOLDEN_RATIO_FRACTION = 0.61803398875;
const PLACEMENT_ATTEMPTS = 36;
const INNER_RING = 0.19;
const LABEL_HEIGHT = 40;

export interface Dot {
  project: MeasuredProject;
  x: number;
  y: number;
  radius: number;
  color: string;
}

export interface Callout {
  project: MeasuredProject;
  color: string;
  /** The box that holds the label. */
  box: { x: number; y: number; width: number; height: number };
  /** Leader line from the dot to the box, as SVG path data. */
  leader: string;
  /** The repository name, shortened to fit the box. */
  text: string;
}

export interface RadarLayout {
  width: number;
  height: number;
  centerX: number;
  centerY: number;
  outerRadius: number;
  compact: boolean;
  /** True when every dot belongs to one topic and the sectors are not used. */
  singleTopic: boolean;
  /** Colour of the outer arc for each of the six sectors. */
  sectorColors: string[];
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
  const height = width < 480 ? 340 : 410;
  const centerX = width / 2;
  const centerY = height / 2;
  const outerRadius = Math.min(centerX * 0.86, centerY * 0.865);
  const compact = width < 620;

  const value = (project: MeasuredProject) => project[metric] ?? 0;
  const plotted = projects
    .filter((project) => project[metric] !== null)
    .sort((a, b) => value(b) - value(a) || a.id - b.id);
  const largestValue = Math.max(1, ...plotted.map(value));
  const mostStars = Math.max(1, ...plotted.map((project) => project.stars));

  const sectorOf = (project: MeasuredProject) => topic || project.topics[0];
  const singleTopic = Boolean(topic) || new Set(plotted.map((p) => p.topics[0])).size === 1;
  const sectorAngle = singleTopic ? TAU : TAU / TOPICS.length;

  const dots: Dot[] = [];
  for (const project of plotted) {
    const distance =
      outerRadius *
      (INNER_RING + (0.75 * Math.log1p(Math.max(0, value(project)))) / Math.log1p(largestValue));
    const radius = (3.1 + 6.3 * Math.sqrt(project.stars / mostStars)) * (compact ? 0.82 : 1);
    const sectorStart =
      (singleTopic ? 0 : topicIndex(sectorOf(project)) * sectorAngle) - Math.PI / 2;

    let best = { x: 0, y: 0, clearance: Number.NEGATIVE_INFINITY };
    for (let attempt = 0; attempt < PLACEMENT_ATTEMPTS; attempt++) {
      const fraction = (project.id * GOLDEN_RATIO_FRACTION + attempt * 0.381966) % 1;
      const angle = sectorStart + sectorAngle * (0.06 + 0.88 * fraction);
      const x = centerX + distance * Math.cos(angle);
      const y = centerY + distance * Math.sin(angle);
      const clearance = Math.min(
        ...dots.map((other) => Math.hypot(x - other.x, y - other.y) - other.radius - radius),
      );
      if (clearance > best.clearance) best = { x, y, clearance };
      if (clearance > 2) break;
    }
    dots.push({ project, x: best.x, y: best.y, radius, color: topicColor(sectorOf(project)) });
  }

  return {
    width,
    height,
    centerX,
    centerY,
    outerRadius,
    compact,
    singleTopic,
    sectorColors: TOPICS.map((item) =>
      singleTopic ? topicColor(topic || plotted[0]?.topics[0]) : item.color,
    ),
    dots,
    callouts: placeCallouts(dots, { width, height, centerX, compact }),
  };
}

/** Label the leading dots at the left and right edge, where they cover the fewest dots. */
function placeCallouts(
  dots: readonly Dot[],
  chart: { width: number; height: number; centerX: number; compact: boolean },
): Callout[] {
  const { width, height, centerX, compact } = chart;
  const count = compact ? 2 : width < 630 ? 4 : 6;
  const boxWidth = compact ? Math.min(92, width * 0.27) : Math.min(135, width * 0.21);
  const maxCharacters = Math.floor((boxWidth - 12) / (compact ? 6.3 : 7.4));
  const callouts: Callout[] = [];
  const taken: { side: number; y: number }[] = [];

  for (const dot of dots.slice(0, count)) {
    const side = dot.x < centerX ? -1 : 1;
    const left = side < 0 ? 12 : width - boxWidth - 12;

    let middle: number | undefined;
    let lowestCost = Number.POSITIVE_INFINITY;
    for (let y = 30; y < height - 18; y += 4) {
      if (taken.some((other) => other.side === side && Math.abs(other.y - y) < 47)) continue;
      const coversDot = dots.some(
        (other) =>
          other.x + other.radius + 5 > left &&
          other.x - other.radius - 5 < left + boxWidth &&
          Math.abs(other.y - y) < other.radius + 23,
      );
      if (coversDot) continue;
      // On narrow charts the middle band is where the dots are.
      const cost = Math.abs(y - dot.y) + (compact && y > 78 && y < height - 78 ? 40 : 0);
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
      color: dot.color,
      box: { x: left, y: middle - LABEL_HEIGHT / 2, width: boxWidth, height: LABEL_HEIGHT },
      leader: `M${dot.x} ${dot.y} L${edge - side * 9} ${middle} H${edge + side * 4}`,
      text: name.length > maxCharacters ? `${name.slice(0, maxCharacters - 1)}…` : name,
    });
  }
  return callouts;
}
