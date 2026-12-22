import { Layers3, SlidersHorizontal, X } from 'lucide-react';
import type { Filters } from '../domain/ranking';
import { TOPICS } from '../domain/topics';
import { useI18n } from '../i18n';

interface FilterBarProps {
  filters: Filters;
  /** Languages present in the current view, sorted. */
  languages: string[];
  onChange: (filter: Partial<Filters>) => void;
}

export function FilterBar({ filters, languages, onChange }: FilterBarProps) {
  const { m } = useI18n();
  return (
    <div className="filters">
      <div className="topicBar">
        <button
          type="button"
          className={filters.topic ? '' : 'selected'}
          aria-pressed={!filters.topic}
          onClick={() => onChange({ topic: '' })}
        >
          <Layers3 />
          {m.filters.allTopics}
        </button>
        {TOPICS.map((topic) => {
          const selected = filters.topic === topic.id;
          return (
            <button
              type="button"
              key={topic.id}
              className={selected ? 'selected' : ''}
              aria-pressed={selected}
              onClick={() => onChange({ topic: selected ? '' : topic.id })}
            >
              <i style={{ background: topic.color }} />
              {topic.label}
            </button>
          );
        })}
      </div>
      <label className={filters.language ? 'language enabled' : 'language'}>
        <SlidersHorizontal />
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
  );
}

interface FilterNoteProps {
  query: string;
  hint?: string;
  /** First day of the imported X week, shown on the X view. */
  xWeek?: string;
  onClearQuery: () => void;
}

/** What the list below shows: the active text filter and, outside Discover, how the view ranks. */
export function FilterNote({ query, hint, xWeek, onClearQuery }: FilterNoteProps) {
  const { m } = useI18n();
  return (
    <div className="explanation">
      {query && (
        <button type="button" aria-label={m.filters.clearQuery(query)} onClick={onClearQuery}>
          {query}
          <X />
        </button>
      )}
      {hint}
      {xWeek && <span>{m.filters.xWeek(xWeek)}</span>}
    </div>
  );
}
