import type { CSSProperties } from 'react';
import { TOPICS, type TopicId } from '../../domain/topics';
import { useI18n } from '../../i18n';
import { INK, TOPIC_COLOR } from './colors';

interface TopicFilterProps {
  topic: TopicId | '';
  /** Projects of the view per topic, before the topic filter. */
  counts: Record<TopicId, number>;
  total: number;
  onSelect: (topic: TopicId | '') => void;
}

/**
 * One control for the topic, in the order of the sectors. It is a list beside
 * the dial where there is room and a row of tabs where there is not; the
 * chosen topic fills with its colour.
 */
export function TopicFilter({ topic, counts, total, onSelect }: TopicFilterProps) {
  const { m, format } = useI18n();
  return (
    <nav className="topicFilter" aria-label={m.stage.topics}>
      <h2>{m.stage.topics}</h2>
      <div>
        <button
          type="button"
          aria-pressed={!topic}
          style={{ '--c': INK } as CSSProperties}
          onClick={() => onSelect('')}
        >
          <i />
          {m.filters.allTopics}
          <span className="mono" aria-hidden="true">
            {format.number(total)}
          </span>
        </button>
        {TOPICS.map((item) => (
          <button
            type="button"
            key={item.id}
            aria-pressed={topic === item.id}
            style={{ '--c': TOPIC_COLOR[item.id] } as CSSProperties}
            onClick={() => onSelect(topic === item.id ? '' : item.id)}
          >
            <i />
            {item.label}
            <span className="mono" aria-hidden="true">
              {format.number(counts[item.id])}
            </span>
          </button>
        ))}
      </div>
    </nav>
  );
}
