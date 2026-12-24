import { latestObservation, type Project } from './project';

/** The observation made when the project was saved is always kept, plus the most recent ones. */
const MAX_LATER = 120;

/** Append observations to a saved project without losing its baseline. */
export function withObservations(saved: Project, later: Project['history']): Project['history'] {
  const [baseline, ...rest] = saved.history;
  return [baseline, ...[...rest, ...later].slice(-MAX_LATER)];
}

/**
 * Bring a saved project up to date with the feed. The baseline stays the
 * moment it was saved. Returns the same object when the feed has nothing newer.
 */
export function followFeed(saved: Project, tracked: Project | undefined): Project {
  if (!tracked || tracked.id !== saved.id) return saved;
  const knownUntil = latestObservation(saved)[0];
  const later = tracked.history.filter(([time]) => time > knownUntil);
  if (later.length === 0) return saved;
  return {
    ...tracked,
    firstSeenAt: saved.firstSeenAt,
    history: withObservations(saved, later),
  };
}
