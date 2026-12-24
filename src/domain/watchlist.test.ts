import { expect, it } from 'vitest';
import { NOW, project } from '../test/factories';
import { followFeed, withObservations } from './watchlist';

const HOUR = 3600;

it('appends newer readings and keeps the moment of saving as the baseline', () => {
  const saved = { ...project({ stars: [100] }), history: [[NOW - 30 * HOUR, 100, 5] as const] };
  const tracked = {
    ...project({ stars: [90, 100, 150] }),
    name: 'owner/renamed',
    release: { tagName: 'v2', publishedAt: '' },
  };
  const current = followFeed(saved, tracked);
  expect(current.history.map(([, stars]) => stars)).toEqual([100, 100, 150]);
  expect(current.history[0]).toEqual(saved.history[0]);
  expect(current.firstSeenAt).toBe(saved.firstSeenAt);
  expect(current).toMatchObject({ name: 'owner/renamed', release: { tagName: 'v2' } });
});

it('returns the same object when there is nothing newer or the project is not tracked', () => {
  const saved = project();
  expect(followFeed(saved, project())).toBe(saved);
  expect(followFeed(saved, undefined)).toBe(saved);
  expect(followFeed(saved, project({ id: 2, stars: [1, 2, 3] }))).toBe(saved);
});

it('drops the oldest later readings first, never the baseline', () => {
  const saved = project({ stars: Array.from({ length: 121 }, (_, index) => index) });
  const history = withObservations(saved, [[NOW + HOUR, 999, 0]]);
  expect(history).toHaveLength(121);
  expect([history[0][1], history[1][1], history[120][1]]).toEqual([0, 2, 999]);
});
