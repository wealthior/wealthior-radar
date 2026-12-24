import { releaseFeedUrl } from './links';
import type { Project } from './project';
import { escapeXml } from './xml';

/** A list of the projects' release feeds that any feed reader can import. */
export function toOpml(projects: readonly Pick<Project, 'name'>[]): string {
  const outlines = projects.map((project) => {
    const name = escapeXml(project.name);
    return `    <outline type="rss" text="${name}" title="${name}" xmlUrl="${escapeXml(releaseFeedUrl(project))}"/>`;
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<opml version="2.0">',
    '  <head><title>Releases from my Wealthior Radar watchlist</title></head>',
    '  <body>',
    ...outlines,
    '  </body>',
    '</opml>',
    '',
  ].join('\n');
}
