import type { CSSProperties } from 'react';
import type { MeasuredProject } from '../domain/metrics';
import { ownerOf, repositoryOf } from '../domain/project';
import type { Board } from '../domain/ranking';
import { useI18n } from '../i18n';
import { formatMetric } from './metricText';
import { topicColor } from './radar/colors';
import { Avatar } from './ui/Avatar';
import { StarCount } from './ui/StarCount';

const PLACES = 5;

interface RankingProps {
  title: string;
  board: Board;
  picked: MeasuredProject;
  onPick: (project: MeasuredProject) => void;
}

/**
 * The leaders as a list, for screens too narrow for cards beside the dial.
 * The numbers match the numbered dots on the radar.
 */
export function Ranking({ title, board, picked, onPick }: RankingProps) {
  const i18n = useI18n();
  return (
    <section className="ranking">
      <h2 className="visuallyHidden">{title}</h2>
      <ol>
        {board.projects.slice(0, PLACES).map((project, index) => (
          <li key={project.id} style={{ '--place': index } as CSSProperties}>
            <button
              type="button"
              className={project.id === picked.id ? 'chosen' : undefined}
              style={{ '--c': topicColor(project) } as CSSProperties}
              onClick={() => onPick(project)}
            >
              <em>{index + 1}</em>
              <Avatar project={project} />
              <span className="who">
                <strong>{repositoryOf(project)}</strong>
                <small>{ownerOf(project)}</small>
              </span>
              <span className="rankingValue">
                <b className={(project[board.metric] ?? 0) < 0 ? 'mono neg' : 'mono'}>
                  {formatMetric(project, board.metric, i18n)}
                </b>
                {board.metric !== 'stars' && (
                  <small>
                    <StarCount value={project.stars} />
                  </small>
                )}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
