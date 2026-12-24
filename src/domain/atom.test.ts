// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { feedJson, NOW, project } from '../test/factories';
import { arrivalsFeed, atomFeeds, isoWeek, lastFullWeek, weeklyFeed } from './atom';
import { decodeFeed } from './feed';
import { DAY } from './metrics';
import { toOpml } from './opml';
import type { Observation } from './project';

const SITE = new URL('https://example.github.io/radar/');

function parse(xml: string) {
  const document = new DOMParser().parseFromString(xml, 'application/xml');
  expect(document.querySelector('parsererror')).toBeNull();
  return document;
}
const texts = (root: ParentNode, selector: string) =>
  [...root.querySelectorAll(selector)].map((element) => element.textContent);
const html = (entry: Element) =>
  new DOMParser().parseFromString(entry.querySelector('content')?.textContent ?? '', 'text/html');

describe('weeks', () => {
  // NOW is Friday, 15 January 2027, 08:00 UTC.
  const monday = Date.UTC(2027, 0, 11) / 1000;

  it('ends the last full week on the most recent Monday', () => {
    expect(lastFullWeek(NOW)).toEqual({ start: monday - 7 * DAY, end: monday });
    expect(lastFullWeek(monday).end).toBe(monday);
    expect(lastFullWeek(monday - 1).end).toBe(monday - 7 * DAY);
  });

  it('numbers weeks as ISO 8601 does, also around New Year', () => {
    expect(isoWeek(monday)).toBe('2027-W02');
    expect(isoWeek(Date.UTC(2026, 11, 21) / 1000)).toBe('2026-W52');
    expect(isoWeek(Date.UTC(2026, 11, 28) / 1000)).toBe('2026-W53');
    expect(isoWeek(Date.UTC(2024, 11, 30) / 1000)).toBe('2025-W01');
  });
});

describe('weeklyFeed', () => {
  const { start, end } = lastFullWeek(NOW);
  const history = (before: number, after: number, now: number): Observation[] => [
    [start + 1400, before, 1],
    [end + 1400, after, 2],
    [NOW, now, 3],
  ];
  const feed = decodeFeed(
    feedJson([
      project({ id: 1, name: 'a/steady', history: history(1000, 1300, 9999) }),
      project({ id: 2, name: 'a/rocket', history: history(2000, 7000, 7001) }),
      project({ id: 3, name: 'a/late', history: [[NOW, 50_000, 3]] }),
      project({ id: 4, name: 'a/shrinking', history: history(900, 800, 800) }),
    ]),
  );

  it('ranks by what was gained within the week, not since', () => {
    const document = parse(weeklyFeed(feed, SITE));
    const [entry] = document.querySelectorAll('entry');
    expect(entry.querySelector('title')?.textContent).toBe(
      'Week 1: a/rocket leads with +5,000 stars',
    );
    expect(texts(html(entry), 'ol a')).toEqual(['a/rocket', 'a/steady']);
    expect(html(entry).body.textContent).toContain('a/steady: +300 stars, 1,300 in total.');
    expect(html(entry).body.textContent).toContain(
      'from 2027-01-04 00:23 to 2027-01-11 00:23 UTC, measured on 3 projects',
    );
    expect(entry.querySelector('updated')?.textContent).toBe('2027-01-11T00:00:00.000Z');
  });

  it('compares all projects between the same two readings when a run was missed', () => {
    const late = 18 * 3600;
    const shifted = decodeFeed(
      feedJson([
        project({ id: 1, name: 'a/early', history: history(1000, 1300, 1300) }),
        project({
          id: 2,
          name: 'a/half',
          history: [
            [start + late, 10, 1],
            [end + 1400, 5000, 2],
            [NOW, 5000, 3],
          ],
        }),
      ]),
    );
    expect(
      texts(html(parse(weeklyFeed(shifted, SITE)).querySelector('entry') as Element), 'ol a'),
    ).toEqual(['a/early']);
    const onlyLate = decodeFeed(
      feedJson([
        project({
          history: [
            [start + late, 10, 1],
            [end - 1400, 60, 2],
            [NOW, 70, 3],
          ],
        }),
      ]),
    );
    expect(weeklyFeed(onlyLate, SITE)).toContain('from 2027-01-04 18:00 to 2027-01-10 23:36 UTC');
  });

  it('has no entry without readings at both ends of the week', () => {
    const young = decodeFeed(feedJson([project({ stars: [100, 200] })]));
    expect(parse(weeklyFeed(young, SITE)).querySelector('entry')).toBeNull();
  });
});

describe('arrivalsFeed', () => {
  const feed = decodeFeed(
    feedJson([
      project({ id: 1, name: 'a/older', stars: [100, 200, 300], topics: ['llm'] }),
      project({
        id: 2,
        name: 'a/newer',
        stars: [1200, 1300],
        topics: ['react'],
        description: '<img src=x onerror=alert(1)> & "more" \u0001',
      }),
      project({ id: 3, name: 'a/veteran', firstSeenAt: NOW - 20 * DAY }),
    ]),
  );

  it('lists recent arrivals, newest first, with the counters at entry', () => {
    const document = parse(arrivalsFeed(feed, SITE));
    expect(texts(document, 'entry > title')).toEqual([
      'a/newer: <img src=x onerror=alert(1)> & "more" ',
      'a/older',
    ]);
    const [entry] = document.querySelectorAll('entry');
    expect(entry.querySelector('link')?.getAttribute('href')).toBe('https://github.com/a/newer');
    expect(html(entry).body.textContent).toContain('1,200 stars and 120 forks when it entered');
  });

  it('never turns a description into markup', () => {
    const [entry] = parse(arrivalsFeed(feed, SITE)).querySelectorAll('entry');
    expect(html(entry).querySelector('img')).toBeNull();
    expect(html(entry).body.textContent).toContain('<img src=x onerror=alert(1)>');
  });

  it('can be limited to a topic', () => {
    expect(texts(parse(arrivalsFeed(feed, SITE, 'react')), 'entry > id')).toEqual([
      'tag:example.github.io,2026-12:/radar/repository/2',
    ]);
  });

  it('gives every feed an address and an identity of its own', () => {
    const feeds = Object.entries(atomFeeds(feed, SITE));
    expect(feeds).toHaveLength(8);
    const identities = feeds.map(([path, xml]) => {
      const document = parse(xml);
      expect(document.querySelector('link[rel=self]')?.getAttribute('href')).toBe(SITE.href + path);
      return document.querySelector('feed > id')?.textContent;
    });
    expect(new Set(identities).size).toBe(8);
  });
});

it('writes the release feeds of saved projects as OPML', () => {
  const document = parse(toOpml([{ name: 'a/b' }, { name: 'c/d' }]));
  expect(
    [...document.querySelectorAll('outline')].map((outline) => outline.getAttribute('xmlUrl')),
  ).toEqual(['https://github.com/a/b/releases.atom', 'https://github.com/c/d/releases.atom']);
});
