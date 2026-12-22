import { ArrowUpRight } from 'lucide-react';
import { hackerNewsSearchUrl, hackerNewsStoryUrl, xSearchUrl } from '../../domain/links';
import { DAY, type MeasuredProject, type XCounts } from '../../domain/metrics';
import { useI18n } from '../../i18n';
import { isoDate } from '../../i18n/format';
import { XLogo } from '../ui/icons';

interface CommunityLinksProps {
  project: MeasuredProject;
  xCounts: XCounts;
  onImportXCounts: () => void;
}

/** Where a project is being talked about: X and Hacker News. */
export function CommunityLinks({ project, xCounts, onImportXCounts }: CommunityLinksProps) {
  const { m } = useI18n();
  const week = xCounts[project.name];
  const weekStart = week ? Date.parse(week.start) / 1000 : 0;
  const busiestDay = week ? Math.max(1, ...week.days) : 1;

  return (
    <div className="network">
      <div className="between">
        <h3>{m.community.title}</h3>
        <button type="button" className="textlink" onClick={onImportXCounts}>
          <XLogo />
          {m.community.importCounts}
        </button>
      </div>
      <a className="networkRow" href={xSearchUrl(project)} target="_blank" rel="noreferrer">
        <XLogo />
        <span>{m.community.postsLinking}</span>
        <b>{project.xPosts ?? m.community.searchX}</b> <ArrowUpRight />
      </a>
      {week && (
        <div>
          <small>
            {week.start} / {isoDate(weekStart + 6 * DAY)} UTC
          </small>
          <div className="week">
            {week.days.map((posts, day) => {
              const date = isoDate(weekStart + day * DAY);
              return (
                <div key={date}>
                  <b>{posts}</b>
                  <i style={{ height: 3 + (28 * posts) / busiestDay }} />
                  <small>{date.slice(-2)}</small>
                </div>
              );
            })}
          </div>
        </div>
      )}
      {project.stories.length > 0 ? (
        project.stories.map((story) => (
          <a
            key={story.id}
            className="networkRow"
            href={hackerNewsStoryUrl(story)}
            target="_blank"
            rel="noreferrer"
          >
            <i className="hn">Y</i>
            <span>{m.community.points(story.points)}</span>
            <b>{m.community.comments(story.comments)}</b>
            <ArrowUpRight />
          </a>
        ))
      ) : (
        <a
          className="networkRow"
          href={hackerNewsSearchUrl(project)}
          target="_blank"
          rel="noreferrer"
        >
          <i className="hn">Y</i>
          <span>Hacker News</span>
          <b>{m.community.search}</b>
          <ArrowUpRight />
        </a>
      )}
    </div>
  );
}
