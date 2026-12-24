import { githubUrl, releaseFeedUrl, releasesUrl } from '../../domain/links';
import type { MeasuredProject, XCounts } from '../../domain/metrics';
import { repositoryOf } from '../../domain/project';
import { recognisedLicense } from '../../domain/upkeep';
import { useI18n } from '../../i18n';
import { SaveButton } from '../SaveButton';
import { Avatar } from '../ui/Avatar';
import { Icon } from '../ui/icons';
import { Period } from '../ui/Period';
import { CommunityLinks } from './CommunityLinks';
import { StarHistory } from './StarHistory';

interface ProjectDetailsProps {
  project: MeasuredProject;
  xCounts: XCounts;
  /** Status of the last action, shown here because the toast is hidden behind the dialog. */
  status: string;
  /** Present on the watchlist, where counters can be refreshed on demand. */
  refresh?: { busy: boolean; run: () => void };
  onCompare: () => void;
  onShare: () => void;
  onImportXCounts: () => void;
}

export function ProjectDetails(props: ProjectDetailsProps) {
  const { m, format } = useI18n();
  const { project, refresh } = props;
  const delta = project.starDelta;
  return (
    <>
      <div className="profile">
        <Avatar project={project} large />
        <div className="who">
          <strong>{repositoryOf(project)}</strong>
          <small>
            {[project.language, recognisedLicense(project)].filter(Boolean).join(' · ')}
          </small>
        </div>
        <span className="spacer" />
        <SaveButton project={project} />
        <a className="button quiet" href={githubUrl(project)} target="_blank" rel="noreferrer">
          GitHub <Icon name="external" />
        </a>
      </div>
      {project.description && <p dir="auto">{project.description}</p>}
      <div className="numbers">
        <span>
          <small>{m.metrics.stars}</small>
          <b>{format.number(project.stars)}</b>
        </span>
        <span>
          <small>{m.metrics.forks}</small>
          <b>{format.number(project.forks)}</b>
        </span>
        <span>
          <small>{m.metrics.starDelta}</small>
          <b className={delta === null ? '' : delta < 0 ? 'neg' : 'pos'}>
            {delta === null ? m.metrics.pending : format.signed(delta)}
          </b>
        </span>
      </div>
      <small>
        {project.baseline ? (
          <Period
            from={format.dateTime(project.baseline[0])}
            to={format.dateTime(project.observedAt)}
          />
        ) : (
          format.dateTime(project.observedAt)
        )}
      </small>
      {props.status && <small role="status">{props.status}</small>}
      {refresh && (
        <button
          type="button"
          className="button quiet"
          disabled={refresh.busy}
          onClick={refresh.run}
        >
          <Icon name="refresh" />
          {refresh.busy ? m.details.checking : m.details.checkGitHub}
        </button>
      )}
      <StarHistory project={project} />
      <div className="projectMeta">
        {m.details.created} {project.createdOn} · {m.details.lastPush} {project.pushedOn || '?'}
        {project.release && (
          <a className="textlink" href={releasesUrl(project)} target="_blank" rel="noreferrer">
            {m.details.latestRelease} · {project.release.tagName}
            <Icon name="external" />
          </a>
        )}
        <a className="textlink" href={releaseFeedUrl(project)} target="_blank" rel="noreferrer">
          <Icon name="feed" size={16} />
          {m.details.followReleases}
        </a>
      </div>
      <CommunityLinks
        project={project}
        xCounts={props.xCounts}
        onImportXCounts={props.onImportXCounts}
      />
      <div className="actions">
        <button type="button" className="button quiet" onClick={props.onCompare}>
          <Icon name="compare" />
          {m.details.compare}
        </button>
        <button type="button" className="button" onClick={props.onShare}>
          <Icon name="share" />
          {m.details.share}
        </button>
      </div>
    </>
  );
}
