import { describe, expect, it } from 'vitest';
import { parseXCounts, storedXCounts, XCountsError } from './xCounts';

const NAME = 'owner/project';
const AFTER_THE_WEEK = Date.parse('2026-01-08');
const rows = Array.from({ length: 7 }, (_, day) => `${NAME},2026-01-0${day + 1},${day}`);
const csv = (lines: string[]) => ['repo,date,posts', ...lines].join('\n');

describe('parseXCounts', () => {
  it('reads seven consecutive days per repository', () => {
    expect(parseXCounts(csv(rows), [NAME], AFTER_THE_WEEK)).toEqual({
      [NAME]: { start: '2026-01-01', days: [0, 1, 2, 3, 4, 5, 6] },
    });
  });

  it('tolerates a byte order mark and Windows line endings', () => {
    const exported = `\uFEFF${csv(rows).replaceAll('\n', '\r\n')}\r\n`;
    expect(Object.keys(parseXCounts(exported, [NAME], AFTER_THE_WEEK))).toEqual([NAME]);
  });

  it.each([
    ['a count that is not a number', csv(rows).replace(',0\n', ',NaN\n')],
    ['a day listed twice', csv(rows).replace('-02', '-01')],
    ['a gap in the week', csv(rows).replace('-07', '-09')],
    ['fewer than seven days', csv(rows.slice(2))],
    ['a repository that is not tracked', csv(rows).replaceAll(NAME, 'another/other')],
    ['a date that does not exist', csv(rows).replace('2026-01-03', '2026-02-30')],
    ['an extra column', csv(rows).replace(',3\n', ',3,secret\n')],
    ['a missing header', rows.join('\n')],
  ])('rejects the whole file for %s', (_, text) => {
    expect(() => parseXCounts(text, [NAME], AFTER_THE_WEEK)).toThrow(XCountsError);
  });

  it('rejects a day that has not ended yet', () => {
    expect(() => parseXCounts(csv(rows), [NAME], AFTER_THE_WEEK - 1)).toThrow(/completed UTC day/);
  });

  it('rejects repositories covering different weeks', () => {
    const later = rows.map((row, day) =>
      row.replace(NAME, 'owner/other').replace(/-0\d,/, `-0${day + 2},`),
    );
    expect(() =>
      parseXCounts(csv([...rows, ...later]), [NAME, 'owner/other'], Date.parse('2026-01-10')),
    ).toThrow(/same week/);
  });
});

describe('storedXCounts', () => {
  it('returns what parseXCounts wrote', () => {
    const counts = parseXCounts(csv(rows), [NAME], AFTER_THE_WEEK);
    expect(storedXCounts(JSON.parse(JSON.stringify(counts)))).toEqual(counts);
  });

  it('leaves out entries that do not have the stored shape', () => {
    const good = { start: '2026-01-01', days: [0, 1, 2, 3, 4, 5, 6] };
    expect(
      storedXCounts({
        'a/good': good,
        'a/short': { start: '2026-01-01', days: [1] },
        'a/text': { start: '2026-01-01', days: ['1', 1, 1, 1, 1, 1, 1] },
        'a/negative': { start: '2026-01-01', days: [-1, 1, 1, 1, 1, 1, 1] },
        'a/date': { start: 'yesterday', days: good.days },
        'a/number': 5,
        'a/null': null,
      }),
    ).toEqual({ 'a/good': good });
  });

  it.each([['text'], [7], [null], [[1, 2]]])('answers %j with no counts', (stored) => {
    expect(storedXCounts(stored)).toEqual({});
  });
});
