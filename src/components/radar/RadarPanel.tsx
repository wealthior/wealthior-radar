import type { MeasuredProject } from '../../domain/metrics';
import type { Board } from '../../domain/ranking';
import { TOPICS, type TopicId } from '../../domain/topics';
import { useI18n } from '../../i18n';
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
  onSelectTopic: (topic: TopicId | '') => void;
  onOpenMethodology: () => void;
}

/**
 * The instrument of the page: the dark disc on the ultramarine stage, in
 * both themes. A click on a topic at the rim narrows the page to it.
 */
export function RadarPanel(props: RadarPanelProps) {
  const { m, format } = useI18n();
  const { board, topic } = props;
  const topicLabel = TOPICS.find((item) => item.id === topic)?.label;
  return (
    <section className={props.expanded ? 'stage expanded' : 'stage'}>
      <div className="stageHead">
        <h2>{m.radar.title}</h2>
        <span className="mono">
          {format.number(board.projects.length)} · {m.metrics[board.metric]}
        </span>
        {topicLabel && (
          <button type="button" className="stageTopic" onClick={() => props.onSelectTopic('')}>
            {topicLabel}
            <Icon name="close" size={14} />
            <span className="visuallyHidden">{m.radar.allTopics}</span>
          </button>
        )}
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
        focus={props.focus}
        hovering={props.hovering}
        reserved={props.expanded ? 110 : 150}
        onSelect={props.onSelect}
        onHover={props.onHover}
        onSelectTopic={props.onSelectTopic}
      />
    </section>
  );
}
