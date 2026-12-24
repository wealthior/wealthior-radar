import { useCallback, useEffect, useState } from 'react';
import { decodeProject, encodeProject } from '../domain/feed';
import { latestObservation, type Project } from '../domain/project';
import { followFeed, withObservations } from '../domain/watchlist';
import { fetchRepository } from '../services/github';
import { readList, readSetting, writeList, writeSetting } from '../services/storage';

const KEY = 'watch';
const FALLBACK_KEY = 'list';

export type SaveResult = 'saved' | 'session-only';

/** A copy of the project whose history starts at its latest observation. */
function startingNow(project: Project): Project {
  // Encoding keeps exactly the stored fields, whatever else the caller's object carries.
  const baseline = latestObservation(project);
  return {
    ...decodeProject(encodeProject(project)),
    firstSeenAt: baseline[0],
    history: [baseline],
  };
}

function decodeAll(stored: unknown[]): Project[] {
  return stored.flatMap((item) => {
    try {
      return [decodeProject(item)];
    } catch {
      return [];
    }
  });
}

/**
 * Projects the visitor saved, each with the counters at the time of saving
 * as its baseline. Stored in IndexedDB, with localStorage as a fallback.
 *
 * Projects that are in the feed are brought up to date from it on load, and
 * the result is stored, so nothing is lost if they leave the sample later.
 */
export function useWatchlist(tracked: readonly Project[]) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [ready, setReady] = useState(false);

  const persist = useCallback(async (next: Project[]): Promise<SaveResult> => {
    setProjects(next);
    const encoded = next.map(encodeProject);
    try {
      await writeList(KEY, encoded);
      return 'saved';
    } catch {
      return writeSetting(FALLBACK_KEY, encoded) ? 'saved' : 'session-only';
    }
  }, []);

  useEffect(() => {
    let active = true;
    readList(KEY)
      .catch(() => readSetting<unknown[]>(FALLBACK_KEY, []))
      .then((stored) => {
        if (!active) return;
        const saved = decodeAll(stored);
        const current = saved.map((project) =>
          followFeed(
            project,
            tracked.find((item) => item.id === project.id),
          ),
        );
        if (current.some((project, index) => project !== saved[index])) void persist(current);
        else setProjects(saved);
        setReady(true);
      });
    return () => {
      active = false;
    };
  }, [tracked, persist]);

  const isSaved = useCallback(
    (project: Pick<Project, 'id'>) => projects.some((saved) => saved.id === project.id),
    [projects],
  );

  /** Add the project with its latest observation as the baseline, or remove it. */
  const toggle = useCallback(
    (project: Project) =>
      persist(
        isSaved(project)
          ? projects.filter((saved) => saved.id !== project.id)
          : [...projects, startingNow(project)],
      ),
    [projects, isSaved, persist],
  );

  /**
   * Read the current counters from GitHub and append them. Throws when
   * GitHub is unavailable or the repository is no longer the one that was
   * saved, for example after a deletion and re-creation under the same name.
   */
  const refresh = useCallback(
    async (project: Pick<Project, 'id' | 'name'>) => {
      const saved = projects.find((item) => item.id === project.id);
      const current = await fetchRepository(project.name);
      if (!saved || !current || current.id !== saved.id)
        throw new Error('The repository changed its identity');
      if (current.name.toLowerCase() !== saved.name.toLowerCase())
        throw new Error('The repository was renamed');
      const observation = latestObservation(current);
      if (observation[0] <= latestObservation(saved)[0])
        throw new Error('The clock went backwards');
      const history = withObservations(saved, [observation]);
      await persist(
        projects.map((item) =>
          item.id === saved.id ? { ...item, pushedOn: current.pushedOn, history } : item,
        ),
      );
    },
    [projects, persist],
  );

  return { projects, ready, isSaved, toggle, refresh };
}
