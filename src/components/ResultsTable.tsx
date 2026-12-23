import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Info,
  Scale,
} from 'lucide-react';
import { githubUrl } from '../domain/links';
import type { MeasuredProject } from '../domain/metrics';
import { ownerOf, repositoryOf } from '../domain/project';
import type { SortKey } from '../domain/ranking';
import { useI18n } from '../i18n';
import { NOTHING } from '../i18n/format';
import { SaveButton } from './SaveButton';
import { Avatar } from './ui/Avatar';

export const PAGE_SIZE = 10;

interface ResultsTableProps {
  /** All rows of the view, already in the chosen order. */
  projects: readonly MeasuredProject[];
  sort: { key: SortKey; ascending: boolean };
  page: number;
  onSort: (key: SortKey) => void;
  onPage: (page: number) => void;
  onSelect: (project: MeasuredProject) => void;
  onCompare: (project: MeasuredProject) => void;
  onAddXCounts: (project: MeasuredProject) => void;
  onExport: () => void;
  onOpenMethodology: () => void;
}

export function ResultsTable(props: ResultsTableProps) {
  const { m, format } = useI18n();
  const { projects, sort } = props;
  const pages = Math.max(1, Math.ceil(projects.length / PAGE_SIZE));
  const page = Math.min(props.page, pages - 1);
  const visible = projects.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const columns: [SortKey, string][] = [
    ['name', m.table.repository],
    ['stars', m.metrics.stars],
    ['starDelta', m.metrics.starDelta],
    ['growthPercent', m.metrics.growthPercent],
    ['forks', m.metrics.forks],
    ['hnPoints', m.metrics.hnPointsShort],
    ['xPosts', m.metrics.xPostsShort],
  ];
  const deltaClass = (delta: number | null) =>
    delta === null ? 'quiet' : delta < 0 ? 'neg' : 'pos';

  return (
    <section className="panel directory" id="table">
      <div className="panelHead">
        <h2>{m.table.title}</h2>
        <em>{projects.length}</em>
        <span className="spacer" />
        <button type="button" className="secondary tiny" onClick={props.onOpenMethodology}>
          <Info />
          {m.table.method}
        </button>
        <button type="button" className="secondary tiny" onClick={props.onExport}>
          <Download />
          CSV
        </button>
      </div>
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              {columns.map(([key, label]) => {
                const active = sort.key === key;
                return (
                  <th
                    key={key}
                    aria-sort={active ? (sort.ascending ? 'ascending' : 'descending') : undefined}
                  >
                    <button
                      type="button"
                      className={active ? 'active' : ''}
                      onClick={() => props.onSort(key)}
                    >
                      {label}
                      {active && sort.ascending ? <ArrowUp /> : <ArrowDown />}
                    </button>
                  </th>
                );
              })}
              <th>{m.table.actions}</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((project) => (
              // The whole row opens the project for pointer users. The button in the
              // first cell does the same for keyboard and screen reader users.
              <tr key={project.id} onClick={() => props.onSelect(project)}>
                <td>
                  <button type="button" className="cellName">
                    <Avatar project={project} />
                    <span className="who">
                      <strong>{repositoryOf(project)}</strong>
                      <small>
                        {ownerOf(project)}
                        {project.language && ` · ${project.language}`}
                      </small>
                    </span>
                  </button>
                </td>
                <td>{format.number(project.stars)}</td>
                <td className={deltaClass(project.starDelta)}>
                  {project.starDelta === null
                    ? m.metrics.pending
                    : format.signed(project.starDelta)}
                </td>
                <td>{format.percent(project.growthPercent)}</td>
                <td>{format.number(project.forks)}</td>
                <td>{project.stories.length ? format.number(project.hnPoints) : NOTHING}</td>
                <td>
                  {project.xPosts ?? (
                    <button
                      type="button"
                      className="inlineX"
                      aria-label={m.table.addXData}
                      title={m.table.addXData}
                      onClick={(event) => {
                        event.stopPropagation();
                        props.onAddXCounts(project);
                      }}
                    >
                      +
                    </button>
                  )}
                </td>
                <td>
                  <div className="actions">
                    <SaveButton project={project} />
                    <button
                      type="button"
                      className="icon"
                      aria-label={m.table.compare(project.name)}
                      onClick={(event) => {
                        event.stopPropagation();
                        props.onCompare(project);
                      }}
                    >
                      <Scale />
                    </button>
                    <a
                      className="icon"
                      href={githubUrl(project)}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={m.table.openOnGitHub(project.name)}
                      onClick={(event) => event.stopPropagation()}
                    >
                      <ArrowUpRight />
                    </a>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="pagination">
        <small>{m.table.page(page + 1, pages)}</small>
        <button
          type="button"
          className="icon"
          aria-label={m.table.previous}
          disabled={page === 0}
          onClick={() => props.onPage(page - 1)}
        >
          <ChevronLeft />
        </button>
        <button
          type="button"
          className="icon"
          aria-label={m.table.next}
          disabled={page >= pages - 1}
          onClick={() => props.onPage(page + 1)}
        >
          <ChevronRight />
        </button>
      </div>
    </section>
  );
}
