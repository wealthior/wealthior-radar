import type { CSSProperties, ReactNode } from 'react';
import type { MeasuredProject } from '../domain/metrics';
import { ownerOf, repositoryOf } from '../domain/project';
import type { Board } from '../domain/ranking';
import { useI18n } from '../i18n';
import { formatMetric } from './metricText';
import { SaveButton } from './SaveButton';
import { Avatar } from './ui/Avatar';
import { Icon } from './ui/icons';
import { StarCount } from './ui/StarCount';

/** The leader is the headline of the page; the ranking continues from second place. */
const FIRST = 1;
const PLACES = 5;

interface LeaderboardProps {
  title: string;
  /** Shown under the heading: the measured period, or the metric. */
  caption: ReactNode;
  board: Board;
  focus: MeasuredProject;
  onSelect: (project: MeasuredProject) => void;
  onHover: (project: MeasuredProject | undefined) => void;
  onCompareTopTwo: () => void;
}

export function Leaderboard(props: LeaderboardProps) {
  const i18n = useI18n();
  const { m } = i18n;
  const { board } = props;
  const magnitude = (project: MeasuredProject) => Math.abs(project[board.metric] ?? 0);
  const largest = Math.max(1, ...board.projects.map(magnitude));

  return (
    <section className="leaders" hidden={board.projects.length <= FIRST}>
      <div className="leadersHead">
        <h2>{props.title}</h2>
        <span className="mono">{props.caption}</span>
      </div>
      <ol>
        {board.projects.slice(FIRST, FIRST + PLACES).map((project, index) => (
          <li
            key={project.id}
            className={project.id === props.focus.id ? 'leader active' : 'leader'}
            style={{ '--place': index } as CSSProperties}
            onMouseEnter={() => props.onHover(project)}
            onMouseLeave={() => props.onHover(undefined)}
          >
            <span className="meter" style={{ width: `${(100 * magnitude(project)) / largest}%` }} />
            <button type="button" onClick={() => props.onSelect(project)}>
              <span className="place mono">{FIRST + index + 1}</span>
              <Avatar project={project} />
              <span className="who">
                <strong>{repositoryOf(project)}</strong>
                <small>
                  {ownerOf(project)}
                  {board.metric !== 'stars' && (
                    <span className="leaderStars">
                      {' · '}
                      <StarCount value={project.stars} />
                    </span>
                  )}
                </small>
              </span>
              <b className={(project[board.metric] ?? 0) < 0 ? 'mono neg' : 'mono'}>
                {formatMetric(project, board.metric, i18n)}
              </b>
            </button>
            <SaveButton project={project} />
          </li>
        ))}
      </ol>
      {board.projects.length > 1 && (
        <button type="button" className="button quiet wide" onClick={props.onCompareTopTwo}>
          <Icon name="compare" />
          {m.leaders.compareTopTwo}
        </button>
      )}
    </section>
  );
}
