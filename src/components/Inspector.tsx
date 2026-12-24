import type { CSSProperties } from 'react';
import { githubUrl } from '../domain/links';
import type { MeasuredProject } from '../domain/metrics';
import { ownerOf, repositoryOf } from '../domain/project';
import type { Board } from '../domain/ranking';
import { TOPICS } from '../domain/topics';
import { useI18n } from '../i18n';
import { formatMetric } from './metricText';
import { topicColor } from './radar/colors';
import { SaveButton } from './SaveButton';
import { Avatar } from './ui/Avatar';
import { Icon } from './ui/icons';
import { pushedAgo, releaseAndLicense } from './upkeepText';

interface InspectorProps {
  project: MeasuredProject;
  board: Board;
  /** Move to the project ranked before or after this one. */
  onStep: (by: -1 | 1) => void;
  onOpenDetails: () => void;
}

/**
 * The one fixed place that shows the chosen project: a field in the colour
 * of its topic. Stepping through the ranking from here spares people from
 * having to hit small dots.
 */
export function Inspector({ project, board, onStep, onOpenDetails }: InspectorProps) {
  const i18n = useI18n();
  const { m, format } = i18n;
  const place = board.projects.findIndex((item) => item.id === project.id);
  const topic = TOPICS.find((item) => item.id === project.topics[0]);
  const facts = [ownerOf(project), topic?.label, project.language].filter(Boolean).join(' · ');
  return (
    <section
      className="inspector"
      style={{ '--c': topicColor(project) } as CSSProperties}
      aria-live="polite"
    >
      <div className="inspectorWho">
        <Avatar project={project} large />
        <div>
          <h2>
            {/* The name leads to everything else there is to know about the project. */}
            <button type="button" onClick={onOpenDetails}>
              {repositoryOf(project)}
            </button>
          </h2>
          <small>{facts}</small>
          <small>
            {[`${m.inspector.pushed} ${pushedAgo(project, format)}`, releaseAndLicense(project)]
              .filter(Boolean)
              .join(' · ')}
          </small>
        </div>
      </div>
      <p dir="auto">{project.description}</p>
      <div className="inspectorValue">
        <b className="mono">{formatMetric(project, board.metric, i18n)}</b>
        <small>
          {board.metric === 'stars'
            ? m.metrics.stars
            : `${m.metrics[board.metric]} · ${format.number(project.stars)} ${m.metrics.stars}`}
        </small>
      </div>
      <div className="inspectorActions">
        <a className="go" href={githubUrl(project)} target="_blank" rel="noreferrer">
          {m.inspector.open}
          <Icon name="external" size={16} />
        </a>
        <button type="button" className="more" onClick={onOpenDetails}>
          {m.inspector.details}
        </button>
        <SaveButton project={project} />
      </div>
      <div className="inspectorSteps">
        <button type="button" aria-label={m.inspector.previous} onClick={() => onStep(-1)}>
          <Icon name="previous" />
        </button>
        <span>{m.inspector.rank(place + 1, board.projects.length)}</span>
        <button type="button" aria-label={m.inspector.next} onClick={() => onStep(1)}>
          <Icon name="next" />
        </button>
      </div>
    </section>
  );
}
