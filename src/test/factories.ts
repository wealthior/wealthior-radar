import { DAY, type MeasuredProject, measure, type TimeWindow } from '../domain/metrics';
import type { Observation, Project } from '../domain/project';

export const NOW = 1_800_000_000;

/** A project with one observation per day, the last one at NOW. */
export function project(overrides: Partial<Project> & { stars?: number[] } = {}): Project {
  const { stars = [100, 110], ...rest } = overrides;
  const history: Observation[] = stars.map((count, index) => [
    NOW - (stars.length - 1 - index) * DAY,
    count,
    Math.round(count / 10),
  ]);
  const id = rest.id ?? 1;
  return {
    id,
    name: `owner/project-${id}`,
    topics: ['llm'],
    language: 'TypeScript',
    avatarId: 0,
    createdOn: '2026-12-01',
    pushedOn: '2026-12-20',
    license: 'MIT',
    description: '',
    release: null,
    firstSeenAt: history[0][0],
    history,
    stories: [],
    ...rest,
  };
}

export function measured(
  overrides: Parameters<typeof project>[0] = {},
  window: TimeWindow = 'all',
): MeasuredProject {
  return measure(project(overrides), window);
}

/** The JSON of a feed as the collector writes it. */
export function feedJson(projects: Project[] = [project()], excluded: unknown[] = []) {
  return {
    version: 3,
    stamp: NOW,
    hnAt: NOW,
    excluded,
    rows: projects.map((item) => ({
      uid: item.id,
      name: item.name,
      tags: item.topics,
      seen: item.firstSeenAt,
      language: item.language,
      avatar: item.avatarId,
      created: item.createdOn,
      pushed: item.pushedOn,
      license: item.license,
      description: item.description,
      release: item.release,
      history: item.history,
      hn: item.stories,
    })),
  };
}
