import { DAY, type XCounts } from './metrics';

/**
 * Import of the CSV written by x-client/radar_x.py.
 *
 * The file comes from the visitor's own machine, but it is still parsed
 * strictly: a half-imported week would show up as a wrong number with no
 * hint that anything is missing. Any irregularity rejects the whole file.
 */

export const X_CSV_HEADER = 'repo,date,posts';
export const X_DAYS = 7;
const MAX_REPOSITORIES = 500;
const MS_PER_DAY = DAY * 1000;

export class XCountsError extends Error {
  override name = 'XCountsError';
}

const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function parseXCounts(
  csv: string,
  knownNames: Iterable<string>,
  now: number = Date.now(),
): XCounts {
  const lines = csv
    .trim()
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/);
  if (lines.shift() !== X_CSV_HEADER) throw new XCountsError(`Expected the header ${X_CSV_HEADER}`);
  if (lines.length === 0 || lines.length > X_DAYS * MAX_REPOSITORIES)
    throw new XCountsError('Unexpected number of rows');

  const known = new Set(knownNames);
  const byRepository = new Map<string, Map<number, number>>();
  for (const line of lines) {
    const fields = line.split(',');
    const [name, date, posts] = fields;
    const day = Date.parse(date);
    if (fields.length !== 3 || !known.has(name))
      throw new XCountsError(`Unknown repository in "${line}"`);
    if (!Number.isFinite(day) || isoDay(day) !== date)
      throw new XCountsError(`Invalid date in "${line}"`);
    if (day + MS_PER_DAY > now) throw new XCountsError(`${date} is not a completed UTC day`);
    if (!/^\d{1,10}$/.test(posts)) throw new XCountsError(`Invalid count in "${line}"`);
    const days = byRepository.get(name) ?? new Map<number, number>();
    if (days.has(day)) throw new XCountsError(`${name} lists ${date} twice`);
    days.set(day, Number(posts));
    byRepository.set(name, days);
  }

  const counts: XCounts = {};
  const starts = new Set<number>();
  for (const [name, days] of byRepository) {
    const dates = [...days.keys()].sort((a, b) => a - b);
    if (dates.length !== X_DAYS || dates[X_DAYS - 1] - dates[0] !== (X_DAYS - 1) * MS_PER_DAY)
      throw new XCountsError(`${name} needs ${X_DAYS} consecutive days`);
    starts.add(dates[0]);
    counts[name] = { start: isoDay(dates[0]), days: dates.map((date) => days.get(date) ?? 0) };
  }
  if (starts.size !== 1) throw new XCountsError('All repositories must cover the same week');
  return counts;
}

const isDayCount = (value: unknown) => Number.isSafeInteger(value) && Number(value) >= 0;

/**
 * Counts as they come back from browser storage. Storage is shared by every
 * page of the same origin and can be edited by hand, so entries that do not
 * have the shape `parseXCounts` writes are left out.
 */
export function storedXCounts(stored: unknown): XCounts {
  if (typeof stored !== 'object' || stored === null || Array.isArray(stored)) return {};
  const counts: XCounts = {};
  for (const [name, entry] of Object.entries(stored).slice(0, MAX_REPOSITORIES)) {
    if (typeof entry !== 'object' || entry === null) continue;
    const { start, days } = entry as { start?: unknown; days?: unknown };
    if (typeof start !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(start)) continue;
    if (!Array.isArray(days) || days.length !== X_DAYS || !days.every(isDayCount)) continue;
    counts[name] = { start, days: [...days] };
  }
  return counts;
}

/** The first day of the imported week, or undefined when nothing is imported. */
export function importedWeek(counts: XCounts): string | undefined {
  return Object.values(counts)[0]?.start;
}
