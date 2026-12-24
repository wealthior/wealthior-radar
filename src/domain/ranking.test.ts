import { describe, expect, it } from 'vitest';
import { measured, NOW } from '../test/factories';
import { DAY } from './metrics';
import { belongsToView, closestInStars, compareBy, matchesFilters, rank } from './ranking';

const names = (projects: { name: string }[]) => projects.map((item) => item.name.split('-')[1]);

describe('compareBy', () => {
  const fast = measured({ id: 1, stars: [10, 90] });
  const slow = measured({ id: 2, stars: [500, 510] });
  const fresh = measured({ id: 3, stars: [300] });

  it('puts the largest value first by default', () => {
    expect(names([slow, fast].sort(compareBy('starDelta')))).toEqual(['1', '2']);
  });

  it('keeps unmeasured projects last in both directions', () => {
    expect(names([fresh, slow, fast].sort(compareBy('starDelta')))).toEqual(['1', '2', '3']);
    expect(names([fresh, slow, fast].sort(compareBy('starDelta', true)))).toEqual(['2', '1', '3']);
  });

  it('breaks ties by name so the order is stable', () => {
    const twin = measured({ id: 4, stars: [10, 90] });
    expect(names([twin, fast].sort(compareBy('starDelta')))).toEqual(['1', '4']);
  });
});

describe('rank', () => {
  it('ranks by the metric and leaves out projects without a value', () => {
    const board = rank([measured({ id: 1, stars: [5] }), measured({ id: 2 })], 'starDelta');
    expect(board).toMatchObject({ metric: 'starDelta', measured: 1 });
    expect(names(board.projects)).toEqual(['2']);
  });

  it('falls back to total stars while nothing can be compared yet', () => {
    const board = rank(
      [measured({ id: 1, stars: [5] }), measured({ id: 2, stars: [9] })],
      'starDelta',
    );
    expect(board).toMatchObject({ metric: 'stars', measured: 0 });
    expect(names(board.projects)).toEqual(['2', '1']);
  });
});

describe('belongsToView', () => {
  it('counts small growing projects as hidden gems', () => {
    expect(belongsToView(measured({ stars: [20, 30] }), 'gems')).toBe(true);
    expect(belongsToView(measured({ stars: [900, 1000] }), 'gems')).toBe(false);
    expect(belongsToView(measured({ stars: [30, 30] }), 'gems')).toBe(false);
    expect(belongsToView(measured({ stars: [30] }), 'gems')).toBe(false);
  });

  it('counts a project as new for three days after it entered the sample', () => {
    expect(belongsToView(measured({ stars: [10, 20, 30] }), 'new')).toBe(true);
    expect(belongsToView(measured({ stars: [10, 20, 30, 40] }), 'new')).toBe(false);
    // The sample remembers the arrival even when early observations were dropped.
    const kept = measured({ stars: [30, 40], firstSeenAt: NOW - 10 * DAY });
    expect(belongsToView(kept, 'new')).toBe(false);
  });

  it('shows only discussed projects under Community', () => {
    const story = { id: '1', points: 1, comments: 0, time: 0 };
    expect(belongsToView(measured({ stories: [story] }), 'community')).toBe(true);
    expect(belongsToView(measured(), 'community')).toBe(false);
  });
});

describe('matchesFilters', () => {
  const item = measured({ topics: ['react'], language: 'Rust', description: 'Terminal UI kit' });
  const none = { topic: '', language: '', query: '', ready: false } as const;

  it('combines topic, language and text', () => {
    expect(matchesFilters(item, none)).toBe(true);
    expect(
      matchesFilters(item, { ...none, topic: 'react', language: 'Rust', query: ' terminal ' }),
    ).toBe(true);
    expect(matchesFilters(item, { ...none, topic: 'llm' })).toBe(false);
    expect(matchesFilters(item, { ...none, language: 'Go' })).toBe(false);
    expect(matchesFilters(item, { ...none, query: 'kubernetes' })).toBe(false);
  });
});

describe('closestInStars', () => {
  it('suggests the project most similar in size', () => {
    const subject = measured({ id: 1, stars: [100] });
    const candidates = [
      subject,
      measured({ id: 2, stars: [5000] }),
      measured({ id: 3, stars: [140] }),
    ];
    expect(closestInStars(subject, candidates)?.id).toBe(3);
    expect(closestInStars(subject, [subject])).toBeUndefined();
  });
});
