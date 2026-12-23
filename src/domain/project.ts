import type { TopicId } from './topics';

/** One reading of the public counters: Unix time in seconds, stars, forks. */
export type Observation = readonly [time: number, stars: number, forks: number];

export interface HackerNewsStory {
  id: string;
  points: number;
  comments: number;
  time: number;
}

export interface Release {
  tagName: string;
  publishedAt: string;
}

export interface Project {
  /** GitHub's numeric repository ID. Stable across renames and transfers. */
  id: number;
  /** `owner/repository` */
  name: string;
  topics: TopicId[];
  language: string;
  /** Numeric ID of the owner's avatar, or 0 when unknown. */
  avatarId: number;
  createdOn: string;
  pushedOn: string;
  license: string;
  description: string;
  release: Release | null;
  /** When the project entered the sample, or for a saved project when it was saved. */
  firstSeenAt: number;
  /** Chronological and never empty. */
  history: Observation[];
  stories: HackerNewsStory[];
}

const REPOSITORY_NAME = /^[\w-]{1,39}\/[\w.-]{1,100}$/;

export function isRepositoryName(value: unknown): value is string {
  if (typeof value !== 'string' || !REPOSITORY_NAME.test(value)) return false;
  const repository = value.split('/')[1];
  return repository !== '.' && repository !== '..';
}

export const ownerOf = (project: Pick<Project, 'name'>) => project.name.split('/')[0];
export const repositoryOf = (project: Pick<Project, 'name'>) => project.name.split('/')[1];

export function latestObservation(project: Pick<Project, 'history'>): Observation {
  return project.history[project.history.length - 1];
}
