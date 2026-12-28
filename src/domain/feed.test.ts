import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { feedJson, NOW, project } from '../test/factories';
import { decodeFeed, decodeProject, encodeProject, FeedError } from './feed';

describe('decodeFeed', () => {
  it('accepts the feed that is about to be published', () => {
    const feed = decodeFeed(JSON.parse(readFileSync('public/feed.json', 'utf8')));
    expect(feed.projects.length).toBeGreaterThan(50);
    for (const item of feed.projects) expect(item.history.at(-1)?.[0]).toBe(feed.observedAt);
  });

  it('maps the short keys of the file to the domain model', () => {
    const story = { id: '42', points: 7, comments: 2, time: NOW };
    const feed = decodeFeed(feedJson([project({ id: 9, stories: [story], topics: ['cli'] })]));
    expect(feed).toMatchObject({ observedAt: NOW, storiesAt: NOW });
    expect(feed.projects[0]).toMatchObject({ id: 9, topics: ['cli'], stories: [story] });
  });

  it('reads when a project entered the sample, and assumes the first observation otherwise', () => {
    const raw = feedJson([project({ id: 1, stars: [10, 20], firstSeenAt: NOW - 500_000 })]);
    expect(decodeFeed(raw).projects[0].firstSeenAt).toBe(NOW - 500_000);
    const { seen: _, ...older } = raw.rows[0];
    const first = raw.rows[0].history[0][0];
    expect(decodeFeed({ ...raw, rows: [older] }).projects[0].firstSeenAt).toBe(first);
  });

  it('drops topics it does not know instead of failing', () => {
    const raw = feedJson();
    raw.rows[0].tags = ['llm', 'quantum'] as never;
    expect(decodeFeed(raw).projects[0].topics).toEqual(['llm']);
  });

  it.each([
    ['another version', (raw: ReturnType<typeof feedJson>) => ({ ...raw, version: 2 })],
    ['no projects', (raw) => ({ ...raw, rows: [] })],
    ['a duplicate project', (raw) => ({ ...raw, rows: [raw.rows[0], raw.rows[0]] })],
    ['a project missing from the latest observation', (raw) => ({ ...raw, stamp: NOW + 1 })],
    [
      'a path instead of a repository name',
      (raw) => ({ ...raw, rows: [{ ...raw.rows[0], name: 'evil/..' }] }),
    ],
    ['markup in a name', (raw) => ({ ...raw, rows: [{ ...raw.rows[0], name: 'a/<script>' }] })],
    [
      'a negative count',
      (raw) => ({ ...raw, rows: [{ ...raw.rows[0], history: [[NOW, -1, 0]] }] }),
    ],
    [
      'a story without a numeric ID',
      (raw) => ({ ...raw, rows: [{ ...raw.rows[0], hn: [{ id: 'x' }] }] }),
    ],
  ])('rejects %s', (_, corrupt) => {
    expect(() => decodeFeed(corrupt(feedJson()))).toThrow(FeedError);
  });

  it('rejects observations that are out of order', () => {
    const raw = feedJson([project({ stars: [1, 2] })]);
    raw.rows[0].history.reverse();
    expect(() => decodeFeed(raw)).toThrow(/out of order/);
  });
});

describe('decodeProject', () => {
  it('shows other people’s text as one plain line', () => {
    const raw = feedJson([project({ release: { tagName: 'v1', publishedAt: '' } })]).rows[0];
    const decoded = decodeProject({
      ...raw,
      description: 'Safe\u202E tool\n\u0000for you',
      release: { tagName: `v1\u202E${'x'.repeat(200)}`, publishedAt: '2026-12-01T00:00:00Z' },
    });
    expect(decoded.description).toBe('Safe tool for you');
    expect(decoded.release?.tagName).toHaveLength(80);
    expect(decoded.release?.tagName.startsWith('v1 x')).toBe(true);
  });

  it('treats a release without a usable name as no release', () => {
    const raw = feedJson().rows[0];
    expect(decodeProject({ ...raw, release: { tagName: '\u200E' } }).release).toBeNull();
    expect(decodeProject({ ...raw, release: { tagName: 7 } }).release).toBeNull();
  });
});

describe('encodeProject', () => {
  it('round-trips a project through storage', () => {
    const original = project({ release: { tagName: 'v1', publishedAt: '2026-12-01T00:00:00Z' } });
    expect(decodeProject(JSON.parse(JSON.stringify(encodeProject(original))))).toEqual(original);
  });
});
