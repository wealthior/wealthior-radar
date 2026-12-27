import type { Feed } from './feed';
import { githubUrl } from './links';
import { DAY, type MeasuredProject, measureFrom } from './metrics';
import type { Project } from './project';
import { compareBy, GEM_MAX_STARS, GEM_MIN_STARS } from './ranking';
import { TOPICS, type TopicId } from './topics';
import { recognisedLicense } from './upkeep';
import { escapeXml } from './xml';

/**
 * The Atom feeds. They are written once per build from the same data as the
 * site, so subscribing needs no server and no account.
 */

export interface Subscription {
  /** Relative to the root of the site. */
  path: string;
  topic?: TopicId;
}

export const WEEKLY: Subscription = { path: 'feeds/weekly.xml' };
export const ARRIVALS: Subscription = { path: 'feeds/new.xml' };
export const ARRIVALS_BY_TOPIC: readonly (Subscription & { topic: TopicId })[] = TOPICS.map(
  ({ id }) => ({ path: `feeds/new-${id}.xml`, topic: id }),
);

const ARRIVALS_FOR = 14 * DAY;
const MAX_ARRIVALS = 50;
const WEEKLY_LEADERS = 10;
const WEEKLY_GEMS = 3;
const TITLE_LENGTH = 110;

interface Entry {
  /** Unique within the site and stable forever. Readers use it to tell entries apart. */
  key: string;
  title: string;
  link: string;
  updated: number;
  html: string;
}

const number = new Intl.NumberFormat('en-US');
const signed = (value: number) => (value > 0 ? '+' : '') + number.format(value);
const rfc3339 = (seconds: number) => new Date(seconds * 1000).toISOString();
/** `2026-12-21 00:41` */
const minute = (seconds: number) => rfc3339(seconds).slice(0, 16).replace('T', ' ');
const topicLabel = (id: TopicId) => TOPICS.find((topic) => topic.id === id)?.label ?? id;

function shorten(value: string, length: number): string {
  const characters = [...value];
  return characters.length <= length ? value : `${characters.slice(0, length - 1).join('')}…`;
}

function atom(site: URL, path: string, title: string, updated: number, entries: Entry[]): string {
  const self = new URL(path, site).href;
  // A tag URI names the feed and its entries independently of where a click leads (RFC 4151).
  const tag = (key: string) => escapeXml(`tag:${site.hostname},2026-12:${site.pathname}${key}`);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="en">',
    `  <id>${tag(path)}</id>`,
    `  <title>${escapeXml(title)}</title>`,
    `  <updated>${rfc3339(updated)}</updated>`,
    '  <author><name>Wealthior Radar</name></author>',
    `  <link rel="self" type="application/atom+xml" href="${escapeXml(self)}"/>`,
    `  <link rel="alternate" type="text/html" href="${escapeXml(site.href)}"/>`,
    ...entries.flatMap((entry) => [
      '  <entry>',
      `    <id>${tag(entry.key)}</id>`,
      `    <title>${escapeXml(entry.title)}</title>`,
      `    <updated>${rfc3339(entry.updated)}</updated>`,
      `    <link rel="alternate" type="text/html" href="${escapeXml(entry.link)}"/>`,
      // The HTML is escaped once as HTML where it is built and once more here as XML.
      `    <content type="html">${escapeXml(entry.html)}</content>`,
      '  </entry>',
    ]),
    '</feed>',
    '',
  ].join('\n');
}

const link = (href: string, label: string) =>
  `<a href="${escapeXml(href)}">${escapeXml(label)}</a>`;

/** Projects that entered the sample in the last two weeks, newest first. */
export function arrivalsFeed(feed: Feed, site: URL, topic?: TopicId): string {
  const entries = feed.projects
    .filter((project) => feed.observedAt - project.firstSeenAt < ARRIVALS_FOR)
    .filter((project) => !topic || project.topics.includes(topic))
    .sort((a, b) => b.firstSeenAt - a.firstSeenAt || a.name.localeCompare(b.name))
    .slice(0, MAX_ARRIVALS)
    .map((project) => arrivalEntry(project, site));
  const { path } = ARRIVALS_BY_TOPIC.find((item) => item.topic === topic) ?? ARRIVALS;
  const title = topic
    ? `Wealthior Radar: new in ${topicLabel(topic)}`
    : 'Wealthior Radar: new projects';
  return atom(site, path, title, entries[0]?.updated ?? feed.observedAt, entries);
}

function arrivalEntry(project: Project, site: URL): Entry {
  const [, stars, forks] = project.history[0];
  const facts = [
    `${number.format(stars)} stars and ${number.format(forks)} forks when it entered`,
    project.language,
    recognisedLicense(project),
    ...project.topics.map(topicLabel),
  ].filter(Boolean);
  // The name is validated, so it can stand in the fragment as it is.
  const onRadar = new URL(`#project=${project.name}`, site).href;
  return {
    key: `repository/${project.id}`,
    title: shorten([project.name, project.description].filter(Boolean).join(': '), TITLE_LENGTH),
    link: githubUrl(project),
    updated: project.firstSeenAt,
    html:
      `<p>${escapeXml(project.description)}</p>` +
      `<p>${escapeXml(facts.join(' · '))}</p>` +
      `<p>${link(githubUrl(project), 'GitHub')} · ${link(onRadar, 'Star history on the radar')}</p>`,
  };
}

/** The last week that ended before a point in time, Monday to Monday in UTC. */
export function lastFullWeek(at: number): Week {
  const today = Math.floor(at / DAY);
  // Day 0 of Unix time was a Thursday.
  const end = (today - ((today + 3) % 7)) * DAY;
  return { start: end - 7 * DAY, end };
}

/** ISO 8601 week, for example `2026-W52`. The Thursday of a week decides its year. */
export function isoWeek(monday: number): string {
  const thursday = new Date((monday + 3 * DAY) * 1000);
  const year = thursday.getUTCFullYear();
  const day = (thursday.getTime() - Date.UTC(year, 0, 1)) / (DAY * 1000);
  return `${year}-W${String(Math.floor(day / 7) + 1).padStart(2, '0')}`;
}

/** The time of the reading closest to a point in time, over all projects, if it is within a day. */
function readingNear(feed: Feed, target: number): number | null {
  const times = new Set(feed.projects.flatMap((project) => project.history.map(([time]) => time)));
  const distance = (time: number) => Math.abs(time - target);
  const closest = [...times].reduce(
    (best, time) => (distance(time) < distance(best) ? time : best),
    Number.POSITIVE_INFINITY,
  );
  return distance(closest) <= DAY ? closest : null;
}

/**
 * One entry about the last full week. It holds only that week: projects can
 * leave the sample, so older weeks could no longer be ranked completely.
 *
 * Every project is measured between the same two readings, the ones closest
 * to the two Mondays, and the entry names their times. A missed run shifts
 * the period by a few hours instead of silencing the week.
 */
export function weeklyFeed(feed: Feed, site: URL): string {
  const week = lastFullWeek(feed.observedAt);
  const from = readingNear(feed, week.start);
  const to = readingNear(feed, week.end);
  const measured =
    from === null || to === null || from >= to
      ? []
      : feed.projects.flatMap((project) => {
          const first = project.history.find(([time]) => time === from);
          const last = project.history.find(([time]) => time === to);
          return first && last ? measureFrom({ ...project, history: [last] }, first) : [];
        });
  const leaders = measured
    .filter((project) => (project.starDelta ?? 0) > 0)
    .sort(compareBy('starDelta'))
    .slice(0, WEEKLY_LEADERS);
  const entries = leaders.length
    ? [weeklyEntry(leaders, measured, arrivalsBetween(feed, week), week, site)]
    : [];
  return atom(
    site,
    WEEKLY.path,
    'Wealthior Radar: the week on GitHub',
    entries[0]?.updated ?? feed.observedAt,
    entries,
  );
}

interface Week {
  start: number;
  end: number;
}

const arrivalsBetween = (feed: Feed, { start, end }: Week) =>
  feed.projects.filter(({ firstSeenAt }) => firstSeenAt >= start && firstSeenAt < end).length;

function weeklyEntry(
  leaders: MeasuredProject[],
  measured: MeasuredProject[],
  arrivals: number,
  { start, end }: Week,
  site: URL,
): Entry {
  const week = isoWeek(start);
  const [leader] = leaders;
  const [from] = leader.baseline ?? [start];
  const isListed = new Set(leaders.map((project) => project.id));
  const gems = measured
    .filter(
      (project) =>
        !isListed.has(project.id) &&
        project.stars >= GEM_MIN_STARS &&
        project.stars <= GEM_MAX_STARS &&
        (project.growthPercent ?? 0) > 0,
    )
    .sort(compareBy('growthPercent'))
    .slice(0, WEEKLY_GEMS);
  const item = (project: MeasuredProject, value: string) =>
    `<li>${link(githubUrl(project), project.name)}: ${value}, ${number.format(project.stars)} in total.` +
    `${project.description && ` ${escapeXml(project.description)}`}</li>`;
  const change = (project: MeasuredProject) => `${signed(project.starDelta ?? 0)} stars`;
  return {
    key: `week/${week}`,
    title: `Week ${Number(week.slice(-2))}: ${leader.name} leads with ${change(leader)}`,
    link: site.href,
    updated: end,
    html: [
      `<p>Net stars gained from ${minute(from)} to ${minute(leader.observedAt)} UTC, `,
      `measured on ${measured.length} projects of the sample.</p>`,
      `<ol>${leaders.map((project) => item(project, change(project))).join('')}</ol>`,
      gems.length
        ? `<p>Small and growing fast:</p><ul>${gems
            .map((project) =>
              item(
                project,
                `${signed(Math.round(project.growthPercent ?? 0))}%, ${change(project)}`,
              ),
            )
            .join('')}</ul>`
        : '',
      arrivals ? `<p>${number.format(arrivals)} of the projects are new this week.</p>` : '',
      `<p>${link(site.href, 'Open the radar')}</p>`,
    ].join(''),
  };
}

/** Every feed of the site by path. */
export function atomFeeds(feed: Feed, site: URL): Record<string, string> {
  return Object.fromEntries([
    [WEEKLY.path, weeklyFeed(feed, site)],
    [ARRIVALS.path, arrivalsFeed(feed, site)],
    ...ARRIVALS_BY_TOPIC.map(({ path, topic }) => [path, arrivalsFeed(feed, site, topic)]),
  ]);
}
