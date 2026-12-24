import { describe, expect, it } from 'vitest';
import { measured, NOW } from '../test/factories';
import { matchesFilters } from './ranking';
import { daysSince, isReadyToTry, recognisedLicense } from './upkeep';

const day = (daysAgo: number) =>
  new Date((NOW - daysAgo * 86_400) * 1000).toISOString().slice(0, 10);
const release = { tagName: 'v1', publishedAt: '2027-01-01T00:00:00Z' };

describe('daysSince', () => {
  it('counts calendar days in UTC', () => {
    expect(daysSince(day(0), NOW)).toBe(0);
    expect(daysSince(day(3), NOW)).toBe(3);
  });

  it('has no answer without a date and never goes negative', () => {
    expect(daysSince('', NOW)).toBeNull();
    expect(daysSince(day(-1), NOW)).toBe(0);
  });
});

describe('isReadyToTry', () => {
  const ready = measured({ release, license: 'MIT', pushedOn: day(14) });

  it('needs a release, a recognised licence and a push within 14 days', () => {
    expect(isReadyToTry(ready)).toBe(true);
    expect(isReadyToTry({ ...ready, release: null })).toBe(false);
    expect(isReadyToTry({ ...ready, license: 'NOASSERTION' })).toBe(false);
    expect(isReadyToTry({ ...ready, license: '' })).toBe(false);
    expect(isReadyToTry({ ...ready, pushedOn: day(15) })).toBe(false);
    expect(isReadyToTry({ ...ready, pushedOn: '' })).toBe(false);
  });

  it('is available as a filter', () => {
    const filters = { topic: '', language: '', query: '', ready: true } as const;
    expect(matchesFilters(ready, filters)).toBe(true);
    expect(matchesFilters({ ...ready, release: null }, filters)).toBe(false);
  });
});

it('does not show NOASSERTION as if it were a licence', () => {
  expect(recognisedLicense({ license: 'NOASSERTION' })).toBe('');
  expect(recognisedLicense({ license: 'MIT' })).toBe('MIT');
});
