import { describe, expect, it } from 'vitest';
import { feedJson, NOW, project } from '../test/factories';
import { decodeFeed } from './feed';
import { DAY } from './metrics';
import { changesSince } from './visit';

const iso = (seconds: number) => new Date(seconds * 1000).toISOString();
const projects = [
  project({ id: 1, stars: [100, 110, 150] }),
  project({ id: 2, stars: [500, 500, 900] }),
  project({ id: 3, stars: [500, 490, 480] }),
  project({
    id: 4,
    stars: [70, 100],
    firstSeenAt: NOW - DAY,
    release: { tagName: 'v1', publishedAt: iso(NOW - 3600) },
  }),
  project({
    id: 5,
    stars: [10, 10, 10],
    release: { tagName: 'v0', publishedAt: iso(NOW - 5 * DAY) },
  }),
];
const feed = decodeFeed(feedJson(projects));
const ids = (items: { id: number }[]) => items.map((item) => item.id);

describe('changesSince', () => {
  it('separates new projects from those that were there before', () => {
    const changes = changesSince(feed, [], NOW - 2 * DAY);
    expect(ids(changes.arrivals)).toEqual([4]);
    expect(ids(changes.gains)).toEqual([2, 1]);
    expect(changes.gains[0].starDelta).toBe(400);
  });

  it('measures gains from the reading the visitor saw', () => {
    const changes = changesSince(feed, [], NOW - DAY);
    expect(changes.gains.map((item) => item.starDelta)).toEqual([400, 40, 30]);
  });

  it('reports releases of saved projects only, and only new ones', () => {
    const saved = [projects[3], projects[4]];
    expect(ids(changesSince(feed, saved, NOW - DAY).releases)).toEqual([4]);
    expect(changesSince(feed, [projects[0]], NOW - DAY).releases).toEqual([]);
  });

  it('claims no gains when the last visit is older than the history', () => {
    expect(changesSince(feed, [], NOW - 60 * DAY).gains).toEqual([]);
  });
});
