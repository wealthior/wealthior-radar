import type { MeasuredProject } from '../../domain/metrics';
import type { Board } from '../../domain/ranking';
import type { TopicId } from '../../domain/topics';
import { useI18n } from '../../i18n';
import { formatMetric } from '../metricText';
import { Icon } from '../ui/icons';
import { RadarChart } from './RadarChart';

interface RadarPanelProps {
  board: Board;
  topic: TopicId | '';
  /** The project under the pointer, or the leader. */
  focus: MeasuredProject;
  hovering: boolean;
  expanded: boolean;
  onToggleExpanded: () => void;
  onSelect: (project: MeasuredProject) => void;
  onHover: (project: MeasuredProject | undefined) => void;
  onOpenMethodology: () => void;
}

/**
 * The radar is always shown on the dark stage, in the light theme too: it is
 * the instrument of the page, and its dots need the contrast.
 */
export function RadarPanel(props: RadarPanelProps) {
  const i18n = useI18n();
  const { m, format } = i18n;
  const { board, focus, topic } = props;
  return (
    <section className={props.expanded ? 'stage expanded' : 'stage'}>
      <div className="stageHead">
        <h2>{m.radar.title}</h2>
        <span className="mono">
          {format.number(board.projects.length)} · {m.metrics[board.metric]}
        </span>
        <span className="spacer" />
        <button type="button" className="iconButton" onClick={props.onOpenMethodology}>
          <Icon name="info" />
          <span className="visuallyHidden">{m.radar.howToRead}</span>
        </button>
        <button
          type="button"
          className="iconButton"
          aria-pressed={props.expanded}
          onClick={props.onToggleExpanded}
        >
          <Icon name={props.expanded ? 'shrink' : 'expand'} />
          <span className="visuallyHidden">
            {props.expanded ? m.radar.collapse : m.radar.expand}
          </span>
        </button>
      </div>
      <RadarChart
        projects={board.projects}
        metric={board.metric}
        topic={topic}
        focus={focus}
        hovering={props.hovering}
        onSelect={props.onSelect}
        onHover={props.onHover}
      />
      <button type="button" className="readout" onClick={() => props.onSelect(focus)}>
        <b>{focus.name}</b>
        <span className="spacer" />
        <strong className="mono">{formatMetric(focus, board.metric, i18n)}</strong>
        <small>{m.metrics[board.metric]}</small>
        <Icon name="forward" />
      </button>
    </section>
  );
}
