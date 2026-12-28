import type { Filters } from '../domain/ranking';
import { useI18n } from '../i18n';
import { Icon } from './ui/icons';

interface FilterBarProps {
  filters: Filters;
  /** Languages present in the current view, sorted. */
  languages: string[];
  /** First day of the imported X week, shown on the X view. */
  xWeek?: string;
  /** GitHub search results come without releases, so the filter is not offered there. */
  canFilterReady: boolean;
  onChange: (filter: Partial<Filters>) => void;
}

export function FilterBar({ filters, languages, xWeek, canFilterReady, onChange }: FilterBarProps) {
  const { m } = useI18n();
  return (
    <div className="filters">
      <div className="refine">
        {filters.query && (
          <button
            type="button"
            className="queryTag"
            aria-label={m.filters.clearQuery(filters.query)}
            onClick={() => onChange({ query: '' })}
          >
            <span>“{filters.query}”</span>
            <Icon name="close" size={16} />
          </button>
        )}
        {xWeek && <span className="mono">{m.filters.xWeek(xWeek)}</span>}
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
        {canFilterReady && (
          <button
            type="button"
            className="toggle"
            aria-pressed={filters.ready}
            title={m.filters.readyHint}
            onClick={() => onChange({ ready: !filters.ready })}
          >
            <Icon name={filters.ready ? 'check' : 'plus'} size={16} />
            {m.filters.ready}
          </button>
        )}
      </div>
    </div>
  );
}
