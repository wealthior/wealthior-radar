import type { HackerNewsStory, Project } from './project';

type Named = Pick<Project, 'name'>;

export const githubUrl = (project: Named) => `https://github.com/${project.name}`;

export const releasesUrl = (project: Named) => `${githubUrl(project)}/releases`;

/** GitHub's own Atom feed of a repository's releases. */
export const releaseFeedUrl = (project: Named) => `${releasesUrl(project)}.atom`;

export const avatarUrl = (project: Pick<Project, 'avatarId'>) =>
  `https://avatars.githubusercontent.com/u/${project.avatarId}?s=96&v=4`;

/** The X query that the local client counts: posts linking to the repository, without reposts. */
export const xQuery = (project: Named) => `url:"${githubUrl(project)}" -is:retweet`;

/** An ordinary search page on x.com. Opening it needs no API access. */
export const xSearchUrl = (project: Named) =>
  `https://x.com/search?src=typed_query&f=live&q=${encodeURIComponent(xQuery(project))}`;

export const hackerNewsSearchUrl = (project: Named) =>
  `https://hn.algolia.com/?query=${encodeURIComponent(`github.com/${project.name}`)}&type=story`;

export const hackerNewsStoryUrl = (story: Pick<HackerNewsStory, 'id'>) =>
  `https://news.ycombinator.com/item?id=${story.id}`;
