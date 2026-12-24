import type { MeasuredProject } from '../domain/metrics';
import { daysSince, recognisedLicense } from '../domain/upkeep';
import { type Format, NOTHING } from '../i18n/format';

/** "3 days ago", measured from the latest reading, not from the visitor's clock. */
export function pushedAgo(project: MeasuredProject, format: Format): string {
  const days = daysSince(project.pushedOn, project.observedAt);
  return days === null ? NOTHING : format.daysAgo(days);
}

/** Release and licence in short, as far as they are known. */
export const releaseAndLicense = (project: MeasuredProject) =>
  [project.release?.tagName, recognisedLicense(project)].filter(Boolean).join(' · ');
