import { ArrowRight, Expand, Info, Scan, Shrink } from 'lucide-react';
import type { MeasuredProject } from '../../domain/metrics';
import type { Board } from '../../domain/ranking';
import { type TopicId, topicColor } from '../../domain/topics';
import { useI18n } from '../../i18n';
import { formatMetric } from '../metricText';
import { RadarChart } from './RadarChart';

interface RadarPanelProps {
  board: Board;
  topic: TopicId | '';
  /** The project under the pointer, or the leader. */
  focus: MeasuredProject;
  expanded: boolean;
  onToggleExpanded: () => void;
  onSelect: (project: MeasuredProject) => void;
  onHover: (project: MeasuredProject | undefined) => void;
  onOpenMethodology: () => void;
}

export function RadarPanel(props: RadarPanelProps) {
  const i18n = useI18n();
  const { m } = i18n;
  const { board, focus, topic } = props;
  return (
    <section className={props.expanded ? 'panel map expand' : 'panel map'}>
      <div className="panelHead">
        <h2>
          <Scan />
          {m.radar.title}
        </h2>
        <em>{board.projects.length}</em>
        <button
          type="button"
          className="icon"
          aria-label={m.radar.howToRead}
          onClick={props.onOpenMethodology}
        >
          <Info />
        </button>
        <span className="spacer" />
        <span className="quiet key">{m.metrics[board.metric]} ↗</span>
        <button
          type="button"
          className="icon"
          aria-label={props.expanded ? m.radar.collapse : m.radar.expand}
          aria-pressed={props.expanded}
          onClick={props.onToggleExpanded}
        >
          {props.expanded ? <Shrink /> : <Expand />}
        </button>
      </div>
      <RadarChart
        projects={board.projects}
        metric={board.metric}
        topic={topic}
        focus={focus}
        onSelect={props.onSelect}
        onHover={props.onHover}
      />
      <button type="button" className="readout" onClick={() => props.onSelect(focus)}>
        <i style={{ background: topicColor(topic || focus.topics[0]) }} />
        <b>{focus.name}</b>
        <span className="spacer" />
        <strong>{formatMetric(focus, board.metric, i18n)}</strong>
        <small>{m.metrics[board.metric]}</small>
        <ArrowRight />
      </button>
    </section>
  );
}
