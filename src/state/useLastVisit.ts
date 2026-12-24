import { useCallback, useState } from 'react';
import { readSetting, writeSetting } from '../services/storage';

const KEY = 'visit';

interface Visit {
  /** Time of the newest observation the visitor has been shown. */
  seen: number;
  /** The one they had been shown before that. Null on a first visit or once dismissed. */
  since: number | null;
}

const isTime = (value: unknown): value is number =>
  Number.isSafeInteger(value) && Number(value) > 0;

/**
 * The observation the visitor saw last time, so the page can say what changed
 * since. Kept in this browser only. Reloading does not count as a new visit:
 * the comparison moves on when the feed does.
 */
export function useLastVisit(observedAt: number): [since: number | null, dismiss: () => void] {
  const [since, setSince] = useState(() => {
    const stored = readSetting<Partial<Visit>>(KEY, {});
    const seen = isTime(stored.seen) ? stored.seen : null;
    const previous =
      seen !== null && seen < observedAt ? seen : isTime(stored.since) ? stored.since : null;
    writeSetting(KEY, { seen: observedAt, since: previous } satisfies Visit);
    return previous;
  });
  const dismiss = useCallback(() => {
    setSince(null);
    writeSetting(KEY, { seen: observedAt, since: null } satisfies Visit);
  }, [observedAt]);
  return [since, dismiss];
}
