import type { Filters } from '../domain/ranking';
import { TOPICS } from '../domain/topics';
import { useI18n } from '../i18n';
import { Icon } from './ui/icons';

interface FilterBarProps {
  filters: Filters;
  /** Languages present in the current view, sorted. */
  languages: string[];
  /** First day of the imported X week, shown on the X view. */
  xWeek?: string;
  onChange: (filter: Partial<Filters>) => void;
}

export function FilterBar({ filters, languages, xWeek, onChange }: FilterBarProps) {
  const { m } = useI18n();
  return (
    <div className="filters">
      <div className="topics">
        <button type="button" aria-pressed={!filters.topic} onClick={() => onChange({ topic: '' })}>
          {m.filters.allTopics}
        </button>
        {TOPICS.map((topic) => {
          const selected = filters.topic === topic.id;
          return (
            <button
              type="button"
              key={topic.id}
              aria-pressed={selected}
              onClick={() => onChange({ topic: selected ? '' : topic.id })}
            >
              {topic.label}
            </button>
          );
        })}
      </div>
      <div className="refine">
        {filters.query && (
          <button
            type="button"
            className="queryTag"
            aria-label={m.filters.clearQuery(filters.query)}
            onClick={() => onChange({ query: '' })}
          >
            “{filters.query}”
            <Icon name="close" size={16} />
          </button>
        )}
        {xWeek && <span className="mono">{m.filters.xWeek(xWeek)}</span>}
        <label className="select topicSelect">
          <select
            aria-label={m.filters.allTopics}
            value={filters.topic}
            onChange={(event) => onChange({ topic: event.target.value as Filters['topic'] })}
          >
            <option value="">{m.filters.allTopics}</option>
            {TOPICS.map((topic) => (
              <option key={topic.id} value={topic.id}>
                {topic.label}
              </option>
            ))}
          </select>
        </label>
        <label className="select">
          <Icon name="filter" />
          <select
            aria-label={m.filters.language}
            value={filters.language}
            onChange={(event) => onChange({ language: event.target.value })}
          >
            <option value="">{m.filters.allLanguages}</option>
            {languages.map((language) => (
              <option key={language}>{language}</option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}
