import { useEffect, useRef, useState } from 'react';
import type { MeasuredProject } from '../../domain/metrics';
import type { Project } from '../../domain/project';
import { matchesQuery } from '../../domain/ranking';
import { useI18n } from '../../i18n';
import { SEARCH_TERM, searchRepositories } from '../../services/github';
import { Avatar } from '../ui/Avatar';
import { Icon } from '../ui/icons';
import { StarCount } from '../ui/StarCount';

const SUGGESTIONS = 6;

interface SearchProjectsProps {
  /** The tracked projects, searched as the visitor types. */
  projects: readonly MeasuredProject[];
  onFilter: (query: string) => void;
  onSelect: (project: MeasuredProject) => void;
  onGitHubResults: (projects: Project[], term: string) => void;
}

/** Filters the tracked projects locally, or sends the term to GitHub on request. */
export function SearchProjects(props: SearchProjectsProps) {
  const { m } = useI18n();
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [problem, setProblem] = useState('');
  const pending = useRef<AbortController>(undefined);
  useEffect(() => () => pending.current?.abort(), []);

  const matches = props.projects.filter((project) => matchesQuery(project, query));

  async function searchGitHub() {
    const term = query.trim();
    if (!SEARCH_TERM.test(term)) return setProblem(m.search.invalid);
    pending.current?.abort();
    pending.current = new AbortController();
    setSearching(true);
    setProblem('');
    try {
      const found = await searchRepositories(term, pending.current.signal);
      if (found.length === 0) setProblem(m.search.noResults);
      else props.onGitHubResults(found, term);
    } catch {
      setProblem(m.search.unavailable);
    } finally {
      setSearching(false);
    }
  }

  return (
    <>
      <input
        className="field"
        data-autofocus
        value={query}
        maxLength={70}
        aria-label={m.search.keyword}
        placeholder={m.search.placeholder}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || searching) return;
          if (matches.length > 0) props.onFilter(query);
          else searchGitHub();
        }}
      />
      <div className="actions">
        <button
          type="button"
          className="button"
          disabled={matches.length === 0}
          onClick={() => props.onFilter(query)}
        >
          {m.search.filter} · {matches.length}
        </button>
        <button type="button" className="button quiet" disabled={searching} onClick={searchGitHub}>
          <Icon name="search" />
          {searching ? m.search.searching : m.search.searchGitHub}
        </button>
      </div>
      {problem && <p role="alert">{problem}</p>}
      <div className="found">
        {matches.slice(0, SUGGESTIONS).map((project) => (
          <button type="button" key={project.id} onClick={() => props.onSelect(project)}>
            <Avatar project={project} />
            <b>{project.name}</b>
            <small>
              <StarCount value={project.stars} />
            </small>
          </button>
        ))}
      </div>
      <small>{m.search.note}</small>
    </>
  );
}
