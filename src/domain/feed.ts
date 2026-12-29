import { type Exclusion, isExclusionRule } from './exclusions';
import {
  type HackerNewsStory,
  isRepositoryName,
  type Observation,
  type Project,
  type Release,
} from './project';
import { plainText } from './text';
import { isTopicId } from './topics';

/**
 * The feed is a static JSON file. Its keys are short because every visitor
 * downloads it; this module is the only place that knows them. Everything
 * coming from the network or from browser storage passes through here and is
 * rejected as a whole if it does not have the expected shape.
 */

export const FEED_VERSION = 3;
const MAX_PROJECTS = 500;
/** Longest texts the app shows. The collector cuts earlier; a search result is cut here. */
const MAX_DESCRIPTION = 300;
const MAX_LABEL = 80;

export interface Feed {
  /** When the collector last read GitHub, in Unix seconds. */
  observedAt: number;
  /** When Hacker News was last read. Null if it never succeeded. */
  storiesAt: number | null;
  projects: Project[];
  /** Left out by a rule, the latest check first. Empty in feeds from before version 4.3. */
  excluded: Exclusion[];
}

export class FeedError extends Error {
  override name = 'FeedError';
}

type Json = Record<string, unknown>;

const isRecord = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isCount = (value: unknown): value is number =>
  Number.isSafeInteger(value) && Number(value) >= 0;

const text = (value: unknown) => (typeof value === 'string' ? value : '');

function decodeHistory(raw: unknown, name: string): Observation[] {
  if (!Array.isArray(raw) || raw.length === 0) throw new FeedError(`${name} has no observations`);
  let previous = -1;
  return raw.map((point) => {
    if (!Array.isArray(point) || point.length !== 3 || !point.every(isCount))
      throw new FeedError(`${name} has a malformed observation`);
    if (point[0] <= previous) throw new FeedError(`${name} has observations out of order`);
    previous = point[0];
    return [point[0], point[1], point[2]] as const;
  });
}

function decodeStories(raw: unknown, name: string): HackerNewsStory[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) throw new FeedError(`${name} has malformed stories`);
  return raw.map((story) => {
    if (!isRecord(story) || typeof story.id !== 'string' || !/^\d+$/.test(story.id))
      throw new FeedError(`${name} has a story without a numeric ID`);
    return {
      id: story.id,
      points: isCount(story.points) ? story.points : 0,
      comments: isCount(story.comments) ? story.comments : 0,
      time: isCount(story.time) ? story.time : 0,
    };
  });
}

function decodeRelease(raw: unknown): Release | null {
  if (!isRecord(raw)) return null;
  const tagName = plainText(raw.tagName, MAX_LABEL);
  return tagName ? { tagName, publishedAt: text(raw.publishedAt) } : null;
}

export function decodeProject(raw: unknown): Project {
  if (!isRecord(raw) || !isRepositoryName(raw.name)) throw new FeedError('Project without a name');
  if (!Number.isSafeInteger(raw.uid)) throw new FeedError(`${raw.name} has no numeric ID`);
  const history = decodeHistory(raw.history, raw.name);
  return {
    id: raw.uid as number,
    name: raw.name,
    topics: Array.isArray(raw.tags) ? raw.tags.filter(isTopicId) : [],
    language: plainText(raw.language, MAX_LABEL),
    avatarId: isCount(raw.avatar) ? raw.avatar : 0,
    createdOn: text(raw.created),
    pushedOn: text(raw.pushed),
    license: plainText(raw.license, MAX_LABEL),
    description: plainText(raw.description, MAX_DESCRIPTION),
    release: decodeRelease(raw.release),
    // Feeds written before the field existed start counting at the first observation.
    firstSeenAt: isCount(raw.seen) && raw.seen > 0 ? raw.seen : history[0][0],
    history,
    stories: decodeStories(raw.hn, raw.name),
  };
}

export function encodeProject(project: Project): Json {
  return {
    uid: project.id,
    name: project.name,
    tags: project.topics,
    seen: project.firstSeenAt,
    language: project.language,
    avatar: project.avatarId,
    created: project.createdOn,
    pushed: project.pushedOn,
    license: project.license,
    description: project.description,
    release: project.release,
    history: project.history,
    hn: project.stories,
  };
}

function decodeExclusions(raw: unknown): Exclusion[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) throw new FeedError('Malformed list of excluded repositories');
  return raw.flatMap((entry) => {
    if (!isRecord(entry) || !isRepositoryName(entry.name))
      throw new FeedError('Excluded repository without a name');
    const { uid, at, stars, forks, why } = entry;
    if (!isCount(uid) || !isCount(at) || !isCount(stars) || !isCount(forks) || !Array.isArray(why))
      throw new FeedError(`${entry.name} has a malformed exclusion`);
    // A rule this version does not know has no explanation to show.
    const reasons = why.flatMap((reason) =>
      Array.isArray(reason) && isExclusionRule(reason[0])
        ? [{ rule: reason[0], found: plainText(reason[1], MAX_DESCRIPTION) }]
        : [],
    );
    return reasons.length > 0
      ? [{ id: uid, name: entry.name, checkedAt: at, stars, forks, reasons }]
      : [];
  });
}

export function decodeFeed(raw: unknown): Feed {
  if (!isRecord(raw) || raw.version !== FEED_VERSION)
    throw new FeedError('Unsupported feed version');
  if (!isCount(raw.stamp)) throw new FeedError('Feed without a timestamp');
  if (!Array.isArray(raw.rows) || raw.rows.length === 0 || raw.rows.length > MAX_PROJECTS)
    throw new FeedError('Feed with an implausible number of projects');

  const seen = new Set<number>();
  const projects = raw.rows.map((row) => {
    const project = decodeProject(row);
    if (seen.has(project.id)) throw new FeedError(`${project.name} is listed twice`);
    seen.add(project.id);
    if (project.history[project.history.length - 1][0] !== raw.stamp)
      throw new FeedError(`${project.name} was not part of the latest observation`);
    return project;
  });

  return {
    observedAt: raw.stamp,
    storiesAt: isCount(raw.hnAt) ? raw.hnAt : null,
    projects,
    excluded: decodeExclusions(raw.excluded),
  };
}
