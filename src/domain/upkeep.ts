import { DAY } from './metrics';
import { latestObservation, type Project } from './project';

/** A push within this many days counts as recent. */
export const RECENT_PUSH_DAYS = 14;

/** The SPDX ID, or an empty string when GitHub found no licence it could identify. */
export const recognisedLicense = (project: Pick<Project, 'license'>) =>
  project.license === 'NOASSERTION' ? '' : project.license;

/** Whole days between a calendar date and a point in time, both in UTC. Null without a date. */
export function daysSince(date: string, at: number): number | null {
  const start = Date.parse(date.slice(0, 10)) / 1000;
  if (!Number.isFinite(start)) return null;
  return Math.max(0, Math.floor(at / DAY) - Math.floor(start / DAY));
}

/**
 * What a developer checks before trying something out: there is a release,
 * a licence that GitHub recognises, and someone still pushes. It says
 * nothing about how good the project is.
 */
export function isReadyToTry(
  project: Pick<Project, 'release' | 'license' | 'pushedOn' | 'history'>,
): boolean {
  const age = daysSince(project.pushedOn, latestObservation(project)[0]);
  return (
    project.release !== null &&
    recognisedLicense(project) !== '' &&
    age !== null &&
    age <= RECENT_PUSH_DAYS
  );
}
