import { latestObservation, type Observation, type Project } from './project';

export const HOUR = 3600;
export const DAY = 24 * HOUR;

/** A number of days to look back, or everything the feed retains. */
export type TimeWindow = 1 | 7 | 30 | 'all';
export const TIME_WINDOWS: readonly TimeWindow[] = [1, 7, 30, 'all'];

/**
 * How far an observation may be from the start of a window and still serve
 * as its baseline. The collector runs every six hours and GitHub can delay
 * scheduled jobs, so there is rarely a reading at the exact time.
 */
export const BASELINE_TOLERANCE = 4 * HOUR;

/** Posts per day linking to a repository, imported by the visitor. Keyed by project name. */
export type XCounts = Record<string, { start: string; days: number[] }>;

export interface MeasuredProject extends Project {
  observedAt: number;
  stars: number;
  forks: number;
  /** The earlier observation that deltas refer to. Null if none fits the window. */
  baseline: Observation | null;
  starDelta: number | null;
  forkDelta: number | null;
  growthPercent: number | null;
  hnPoints: number;
  /** Null means not measured, which is different from zero posts. */
  xPosts: number | null;
}

/** The observation closest to a point in time, or null if none is within the tolerance. */
export function observationNear(
  history: readonly Observation[],
  target: number,
): Observation | null {
  const distance = (point: Observation) => Math.abs(point[0] - target);
  const closest = history.reduce<Observation | null>(
    (best, point) => (best === null || distance(point) < distance(best) ? point : best),
    null,
  );
  return closest && distance(closest) <= BASELINE_TOLERANCE ? closest : null;
}

/**
 * Pick the observation to compare the latest one against. A missing baseline
 * is reported as such. Nothing is interpolated or extrapolated.
 */
export function findBaseline(
  history: readonly Observation[],
  window: TimeWindow,
): Observation | null {
  if (history.length < 2) return null;
  const earlier = history.slice(0, -1);
  if (window === 'all') return earlier[0];
  return observationNear(earlier, history[history.length - 1][0] - window * DAY);
}

export function measure(
  project: Project,
  window: TimeWindow,
  xCounts: XCounts = {},
): MeasuredProject {
  return measureFrom(project, findBaseline(project.history, window), xCounts);
}

/** Measure a project against a given earlier observation of it. */
export function measureFrom(
  project: Project,
  baseline: Observation | null,
  xCounts: XCounts = {},
): MeasuredProject {
  const [observedAt, stars, forks] = latestObservation(project);
  const starDelta = baseline ? stars - baseline[1] : null;
  const posts = xCounts[project.name]?.days;
  return {
    ...project,
    observedAt,
    stars,
    forks,
    baseline,
    starDelta,
    forkDelta: baseline ? forks - baseline[2] : null,
    growthPercent:
      baseline && baseline[1] > 0 && starDelta !== null ? (100 * starDelta) / baseline[1] : null,
    hnPoints: project.stories.reduce((sum, story) => sum + story.points, 0),
    xPosts: posts ? posts.reduce((sum, count) => sum + count, 0) : null,
  };
}

/**
 * Two projects can be compared by their deltas only if both were measured
 * over practically the same period.
 */
export function shareBaseline(a: MeasuredProject, b: MeasuredProject): boolean {
  return (
    a.baseline !== null &&
    b.baseline !== null &&
    Math.abs(a.baseline[0] - b.baseline[0]) < HOUR &&
    Math.abs(a.observedAt - b.observedAt) < HOUR
  );
}
