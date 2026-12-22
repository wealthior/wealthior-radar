import { decodeProject } from '../domain/feed';
import { DAY } from '../domain/metrics';
import type { Project } from '../domain/project';
import { isoDate } from '../i18n/format';

/**
 * Calls from the visitor's browser straight to the public GitHub REST API.
 * No credentials are sent and redirects are refused, so the only party that
 * learns about a search is GitHub. Anonymous calls are rate limited per IP.
 */

const API = 'https://api.github.com';
const SEARCH_TIMEOUT_MS = 12_500;
const REPOSITORY_TIMEOUT_MS = 13_000;

export const SEARCH_TERM = /^[\p{L}\p{N}][\p{L}\p{N} #._+/-]{0,69}$/u;
export const SEARCH_MIN_AGE_DAYS = 3;
export const SEARCH_MAX_AGE_DAYS = 90;
export const SEARCH_MIN_STARS = 20;
export const SEARCH_LIMIT = 50;

export class GitHubUnavailable extends Error {
  override name = 'GitHubUnavailable';
}

type Json = Record<string, unknown>;

const REQUEST: RequestInit = {
  credentials: 'omit',
  referrerPolicy: 'no-referrer',
  redirect: 'error',
  cache: 'no-cache',
};

async function get(path: string, signal: AbortSignal): Promise<Json> {
  let response: Response;
  try {
    response = await fetch(API + path, { ...REQUEST, signal });
  } catch (error) {
    throw new GitHubUnavailable('GitHub could not be reached', { cause: error });
  }
  if (!response.ok) throw new GitHubUnavailable(`GitHub answered with HTTP ${response.status}`);
  return (await response.json()) as Json;
}

/** Turn a repository from the REST API into a project with a single observation. */
export function projectFromApi(item: unknown, observedAt: number): Project | null {
  const repository = item as Json;
  if (!repository || repository.fork || repository.archived) return null;
  const owner = repository.owner as Json | undefined;
  const license = repository.license as Json | null | undefined;
  try {
    return decodeProject({
      uid: repository.id,
      name: repository.full_name,
      tags: repository.topics,
      language: repository.language,
      avatar: owner?.id,
      created: String(repository.created_at ?? '').slice(0, 10),
      pushed: String(repository.pushed_at ?? '').slice(0, 10),
      license: license?.spdx_id,
      description: String(repository.description ?? '').slice(0, 260),
      history: [[observedAt, repository.stargazers_count, repository.forks_count]],
    });
  } catch {
    return null;
  }
}

/** Young public repositories matching a term, most stars first. */
export async function searchRepositories(term: string, signal?: AbortSignal): Promise<Project[]> {
  const now = Math.floor(Date.now() / 1000);
  const created = `${isoDate(now - SEARCH_MAX_AGE_DAYS * DAY)}..${isoDate(now - SEARCH_MIN_AGE_DAYS * DAY)}`;
  const query = new URLSearchParams({
    q: `${term} created:${created} archived:false fork:false stars:>=${SEARCH_MIN_STARS}`,
    sort: 'stars',
    order: 'desc',
    per_page: String(SEARCH_LIMIT),
  });
  const timeout = AbortSignal.timeout(SEARCH_TIMEOUT_MS);
  const result = await get(
    `/search/repositories?${query}`,
    signal ? AbortSignal.any([signal, timeout]) : timeout,
  );
  if (result.incomplete_results || !Array.isArray(result.items))
    throw new GitHubUnavailable('GitHub returned an incomplete result');
  return result.items.flatMap((item) => projectFromApi(item, now) ?? []);
}

/** The current counters of one repository, or null if it is no longer a plain public repository. */
export async function fetchRepository(name: string): Promise<Project | null> {
  const now = Math.floor(Date.now() / 1000);
  return projectFromApi(
    await get(`/repos/${name}`, AbortSignal.timeout(REPOSITORY_TIMEOUT_MS)),
    now,
  );
}
