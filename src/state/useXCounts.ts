import { useCallback, useState } from 'react';
import type { XCounts } from '../domain/metrics';
import { storedXCounts } from '../domain/xCounts';
import { readSetting, writeSetting } from '../services/storage';

const KEY = 'xcounts';

/** Imported X counts. Returns the counts and a setter that reports whether they were persisted. */
export function useXCounts() {
  const [counts, setCounts] = useState<XCounts>(() => storedXCounts(readSetting<unknown>(KEY, {})));
  const replace = useCallback((next: XCounts) => {
    setCounts(next);
    return writeSetting(KEY, next);
  }, []);
  return [counts, replace] as const;
}
