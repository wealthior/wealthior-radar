import { ArrowRight, Scale, TrendingUp } from 'lucide-react';
import type { MeasuredProject } from '../domain/metrics';
import { ownerOf, repositoryOf } from '../domain/project';
import type { Board } from '../domain/ranking';
import { type TopicId, topicColor } from '../domain/topics';
import { useI18n } from '../i18n';
import { formatMetric } from './metricText';
import { SaveButton } from './SaveButton';
import { Avatar } from './ui/Avatar';

const PLACES = 5;

interface LeaderboardProps {
  title: string;
  /** Shown at the right of the heading: the measured period, or the metric. */
  caption: string;
  board: Board;
  topic: TopicId | '';
  focus: MeasuredProject;
  onSelect: (project: MeasuredProject) => void;
  onHover: (project: MeasuredProject | undefined) => void;
  onCompareTopTwo: () => void;
}

export function Leaderboard(props: LeaderboardProps) {
  const i18n = useI18n();
  const { m, format } = i18n;
  const { board, topic } = props;
  const magnitude = (project: MeasuredProject) => Math.abs(project[board.metric] ?? 0);
  const largest = Math.max(1, ...board.projects.map(magnitude));

  return (
    <section className="panel leaders">
      <div className="panelHead">
        <h2>
          <TrendingUp />
          {props.title}
        </h2>
        <span className="spacer" />
        <small>{props.caption}</small>
      </div>
      <div className="ranking">
        {board.projects.slice(0, PLACES).map((project, place) => (
          // biome-ignore lint/a11y/noStaticElementInteractions: hover only links the row to its dot on the radar
          <div
            key={project.id}
            className={project.id === props.focus.id ? 'rank on' : 'rank'}
            onMouseEnter={() => props.onHover(project)}
            onMouseLeave={() => props.onHover(undefined)}
          >
            <button type="button" onClick={() => props.onSelect(project)}>
              <em>{String(place + 1).padStart(2, '0')}</em>
              <Avatar project={project} />
              <span className="who">
                <strong>{repositoryOf(project)}</strong>
                <small>{ownerOf(project)}</small>
              </span>
              <span className="amount">
                <b className={(project[board.metric] ?? 0) < 0 ? 'neg' : ''}>
                  {formatMetric(project, board.metric, i18n)}
                </b>
                <small>
                  {board.metric === 'stars'
                    ? project.language
                    : `${format.number(project.stars)} ★`}
                </small>
              </span>
              <span className="meter">
                <i
                  style={{
                    width: `${(100 * magnitude(project)) / largest}%`,
                    background: topicColor(topic || project.topics[0]),
                  }}
                />
              </span>
            </button>
            <SaveButton project={project} />
          </div>
        ))}
      </div>
      {board.projects.length > 1 ? (
        <button type="button" className="footAction" onClick={props.onCompareTopTwo}>
          <Scale />
          {m.leaders.compareTopTwo}
          <ArrowRight />
        </button>
      ) : (
        <button
          type="button"
          className="footAction"
          onClick={() => props.onSelect(board.projects[0])}
        >
          {m.leaders.viewDetails}
          <ArrowRight />
        </button>
      )}
    </section>
  );
}
