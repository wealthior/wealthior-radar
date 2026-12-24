import { githubUrl } from '../domain/links';
import type { MeasuredProject } from '../domain/metrics';
import { ownerOf, repositoryOf } from '../domain/project';
import type { SortKey } from '../domain/ranking';
import { useI18n } from '../i18n';
import { NOTHING } from '../i18n/format';
import { SaveButton } from './SaveButton';
import { Avatar } from './ui/Avatar';
import { Icon, XLogo } from './ui/icons';
import { pushedAgo, releaseAndLicense } from './upkeepText';

export const PAGE_SIZE = 12;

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
  /** Present on the watchlist: the release feeds of the saved projects as a file. */
  onExportReleases?: () => void;
  /** Opens the X counts: the view once counts were imported, the import before. */
  x: { imported: boolean; onOpen: () => void; onManage?: () => void };
  onOpenMethodology: () => void;
}

/** Columns that give way on a phone, where name, stars and change remain. */
const SECONDARY: readonly SortKey[] = ['growthPercent', 'forks'];
/** Columns that already give way on a tablet. */
const TERTIARY: readonly SortKey[] = ['hnPoints', 'xPosts'];

/** The complete list, set on the paper surface like a sheet of figures. */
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
    ['pushedOn', m.table.upkeep],
    ['hnPoints', m.metrics.hnPointsShort],
    ['xPosts', m.metrics.xPostsShort],
  ];
  const priority = (key: SortKey) =>
    SECONDARY.includes(key)
      ? 'secondary'
      : TERTIARY.includes(key)
        ? 'secondary tertiary'
        : key === 'pushedOn'
          ? 'secondary upkeep'
          : undefined;
  const deltaClass = (delta: number | null) =>
    delta === null ? 'pending' : delta < 0 ? 'neg' : 'pos';

  return (
    <section className="sheet paper" id="table">
      <div className="sheetHead">
        <h2>{m.table.title}</h2>
        <span className="mono">{format.number(projects.length)}</span>
        <span className="spacer" />
        <button type="button" className="button quiet" onClick={props.x.onOpen}>
          <XLogo />
          {props.x.imported ? m.intro.xSignals : m.intro.connectX}
        </button>
        {props.x.onManage && (
          <button type="button" className="button quiet" onClick={props.x.onManage}>
            {m.intro.manageX}
          </button>
        )}
        <button type="button" className="button quiet" onClick={props.onOpenMethodology}>
          <Icon name="info" />
          {m.table.method}
        </button>
        <button type="button" className="button quiet" onClick={props.onExport}>
          <Icon name="download" />
          CSV
        </button>
        {props.onExportReleases && (
          <button type="button" className="button quiet" onClick={props.onExportReleases}>
            <Icon name="feed" />
            {m.table.releaseFeeds}
          </button>
        )}
      </div>
      <div className="sheetScroll">
        <table>
          <thead>
            <tr>
              {columns.map(([key, label]) => {
                const active = sort.key === key;
                return (
                  <th
                    key={key}
                    className={priority(key)}
                    aria-sort={active ? (sort.ascending ? 'ascending' : 'descending') : undefined}
                  >
                    <button type="button" onClick={() => props.onSort(key)}>
                      {label}
                      <Icon
                        name={active && sort.ascending ? 'ascending' : 'descending'}
                        size={14}
                      />
                    </button>
                  </th>
                );
              })}
              <th className="secondary">
                <span className="visuallyHidden">{m.table.actions}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((project) => (
              // The whole row opens the project for pointer users. The button in the
              // first cell does the same for keyboard and screen reader users.
              <tr key={project.id} onClick={() => props.onSelect(project)}>
                <td>
                  <button type="button" className="rowName">
                    <Avatar project={project} />
                    <span className="who">
                      <strong>{repositoryOf(project)}</strong>
                      <small>
                        {ownerOf(project)}
                        {project.language && (
                          <span className="secondary"> · {project.language}</span>
                        )}
                      </small>
                    </span>
                  </button>
                </td>
                <td className="mono">{format.number(project.stars)}</td>
                <td className={`mono ${deltaClass(project.starDelta)}`}>
                  {project.starDelta === null
                    ? m.metrics.pending
                    : format.signed(project.starDelta)}
                </td>
                <td className="mono secondary">{format.percent(project.growthPercent)}</td>
                <td className="mono secondary">{format.number(project.forks)}</td>
                <td className="secondary upkeep">
                  {pushedAgo(project, format)}
                  <small>{releaseAndLicense(project)}</small>
                </td>
                <td className="mono secondary tertiary">
                  {project.stories.length ? format.number(project.hnPoints) : NOTHING}
                </td>
                <td className="mono secondary tertiary">
                  {project.xPosts ?? (
                    <button
                      type="button"
                      className="iconButton"
                      aria-label={m.table.addXData}
                      title={m.table.addXData}
                      onClick={(event) => {
                        event.stopPropagation();
                        props.onAddXCounts(project);
                      }}
                    >
                      <Icon name="plus" size={16} />
                    </button>
                  )}
                </td>
                <td className="secondary">
                  <div className="rowActions">
                    <SaveButton project={project} />
                    <button
                      type="button"
                      className="iconButton"
                      aria-label={m.table.compare(project.name)}
                      title={m.table.compare(project.name)}
                      onClick={(event) => {
                        event.stopPropagation();
                        props.onCompare(project);
                      }}
                    >
                      <Icon name="compare" />
                    </button>
                    <a
                      className="iconButton"
                      href={githubUrl(project)}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={m.table.openOnGitHub(project.name)}
                      title={m.table.openOnGitHub(project.name)}
                      onClick={(event) => event.stopPropagation()}
                    >
                      <Icon name="external" />
                    </a>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="sheetFoot">
        <span className="mono">{m.table.page(page + 1, pages)}</span>
        <button
          type="button"
          className="button quiet"
          disabled={page === 0}
          onClick={() => props.onPage(page - 1)}
        >
          <Icon name="previous" />
          {m.table.previous}
        </button>
        <button
          type="button"
          className="button quiet"
          disabled={page >= pages - 1}
          onClick={() => props.onPage(page + 1)}
        >
          {m.table.next}
          <Icon name="next" />
        </button>
      </div>
    </section>
  );
}
