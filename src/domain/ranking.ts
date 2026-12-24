import { DAY, type MeasuredProject } from './metrics';
import type { TopicId } from './topics';
import { isReadyToTry } from './upkeep';

export type Metric = 'stars' | 'starDelta' | 'growthPercent' | 'hnPoints' | 'xPosts';
export type SortKey = Metric | 'forks' | 'name' | 'pushedOn';
export const SORT_KEYS: readonly SortKey[] = [
  'name',
  'stars',
  'starDelta',
  'growthPercent',
  'forks',
  'pushedOn',
  'hnPoints',
  'xPosts',
];

export type ViewId = 'discover' | 'gems' | 'new' | 'community' | 'watchlist' | 'search' | 'x';

/** What each view ranks by. */
export const VIEW_METRIC: Record<ViewId, Metric> = {
  discover: 'starDelta',
  gems: 'growthPercent',
  new: 'starDelta',
  community: 'hnPoints',
  watchlist: 'starDelta',
  search: 'stars',
  x: 'xPosts',
};

export const GEM_MIN_STARS = 20;
export const GEM_MAX_STARS = 999;
/** How long a project counts as a new arrival. */
export const NEW_FOR = 3 * DAY;

export function belongsToView(project: MeasuredProject, view: ViewId): boolean {
  switch (view) {
    case 'gems':
      return (
        project.stars >= GEM_MIN_STARS &&
        project.stars <= GEM_MAX_STARS &&
        project.growthPercent !== null &&
        project.growthPercent > 0
      );
    case 'new':
      return project.observedAt - project.firstSeenAt < NEW_FOR;
    case 'community':
      return project.stories.length > 0;
    case 'x':
      return project.xPosts !== null;
    default:
      return true;
  }
}

export interface Filters {
  topic: TopicId | '';
  language: string;
  query: string;
  /** Only projects with a release, a recognised licence and a recent push. */
  ready: boolean;
}

export function matchesFilters(project: MeasuredProject, filters: Filters): boolean {
  if (filters.topic && !project.topics.includes(filters.topic)) return false;
  if (filters.language && project.language !== filters.language) return false;
  if (filters.ready && !isReadyToTry(project)) return false;
  return matchesQuery(project, filters.query);
}

export function matchesQuery(project: MeasuredProject, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return [project.name, project.language, project.description, ...project.topics]
    .join(' ')
    .toLowerCase()
    .includes(needle);
}

/** Order by a column. Unmeasured values go last in either direction; ties go by name. */
export function compareBy(key: SortKey, ascending = false) {
  return (a: MeasuredProject, b: MeasuredProject): number => {
    const x = a[key];
    const y = b[key];
    if (x === null || y === null) return Number(x === null) - Number(y === null);
    const order = typeof x === 'string' ? x.localeCompare(String(y)) : x - Number(y);
    return (ascending ? order : -order) || a.name.localeCompare(b.name);
  };
}

export interface Board {
  /** Projects in ranking order. */
  projects: MeasuredProject[];
  /** The metric the ranking uses, which is `stars` when the wanted one has no values yet. */
  metric: Metric;
  /** How many projects have a value for the wanted metric. */
  measured: number;
}

/**
 * Rank projects by a metric. Right after launch, or for a fresh watchlist,
 * there is nothing to compare yet. The board then falls back to total stars
 * instead of showing an empty chart.
 */
export function rank(projects: readonly MeasuredProject[], metric: Metric): Board {
  const measured = projects.filter((project) => project[metric] !== null);
  if (measured.length > 0)
    return { projects: measured.sort(compareBy(metric)), metric, measured: measured.length };
  return { projects: [...projects].sort(compareBy('stars')), metric: 'stars', measured: 0 };
}

/** The project closest in size, as a sensible default to compare against. */
export function closestInStars(
  project: MeasuredProject,
  candidates: readonly MeasuredProject[],
): MeasuredProject | undefined {
  const distance = (other: MeasuredProject) => Math.abs(other.stars - project.stars);
  return candidates
    .filter((other) => other.id !== project.id)
    .reduce<MeasuredProject | undefined>(
      (best, other) => (best === undefined || distance(other) < distance(best) ? other : best),
      undefined,
    );
}
