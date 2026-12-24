import type { Feed } from './feed';
import { type MeasuredProject, measure, measureFrom, observationNear } from './metrics';
import type { Project } from './project';
import { compareBy } from './ranking';

export interface VisitChanges {
  /** Projects that entered the sample since, the fastest first. */
  arrivals: MeasuredProject[];
  /** Projects that gained stars since, the largest gain first. */
  gains: MeasuredProject[];
  /** Saved projects with a release published since. */
  releases: Project[];
}

/** What happened between an earlier visit and the current feed. */
export function changesSince(feed: Feed, saved: readonly Project[], since: number): VisitChanges {
  const savedIds = new Set(saved.map((project) => project.id));
  return {
    arrivals: feed.projects
      .filter((project) => project.firstSeenAt > since)
      .map((project) => measure(project, 'all'))
      .sort(compareBy('starDelta')),
    gains: feed.projects
      .filter((project) => project.firstSeenAt <= since)
      .map((project) => measureFrom(project, observationNear(project.history, since)))
      .filter((project) => (project.starDelta ?? 0) > 0)
      .sort(compareBy('starDelta')),
    releases: feed.projects.filter(
      (project) =>
        savedIds.has(project.id) &&
        project.release !== null &&
        Date.parse(project.release.publishedAt) / 1000 > since,
    ),
  };
}
