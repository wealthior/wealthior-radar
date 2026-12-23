import { type MeasuredProject, shareBaseline } from '../../domain/metrics';
import { ownerOf, repositoryOf } from '../../domain/project';
import { useI18n } from '../../i18n';
import { Avatar } from '../ui/Avatar';
import { Icon } from '../ui/icons';
import { Period } from '../ui/Period';

interface CompareProjectsProps {
  project: MeasuredProject;
  other: MeasuredProject;
  /** Everything the second project can be chosen from. */
  candidates: readonly MeasuredProject[];
  onChangeOther: (project: MeasuredProject) => void;
  onOpenOther: () => void;
  onShare: () => void;
}

interface Row {
  label: string;
  values: [number | null, number | null];
  signed?: boolean;
}

export function CompareProjects(props: CompareProjectsProps) {
  const { m, format } = useI18n();
  const { project, other } = props;
  // Deltas only mean the same thing when both were measured over the same period.
  const comparable = shareBaseline(project, other);
  const delta = (value: number | null) => (comparable ? value : null);

  const rows: Row[] = [
    { label: m.metrics.stars, values: [project.stars, other.stars] },
    { label: m.metrics.forks, values: [project.forks, other.forks] },
    {
      label: m.metrics.starDelta,
      values: [delta(project.starDelta), delta(other.starDelta)],
      signed: true,
    },
    {
      label: m.metrics.forkDelta,
      values: [delta(project.forkDelta), delta(other.forkDelta)],
      signed: true,
    },
    { label: m.metrics.xPostsShort, values: [project.xPosts, other.xPosts] },
  ];
  const options = props.candidates
    .filter((candidate) => candidate.id !== project.id)
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <div className="duo">
        <div>
          <Avatar project={project} />
          <strong>{repositoryOf(project)}</strong>
          <small>{ownerOf(project)}</small>
        </div>
        <div>
          <Avatar project={other} />
          <select
            aria-label={m.compare.secondProject}
            value={other.id}
            onChange={(event) => {
              const chosen = options.find((option) => option.id === Number(event.target.value));
              if (chosen) props.onChangeOther(chosen);
            }}
          >
            {options.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
          <small>{ownerOf(other)}</small>
        </div>
      </div>
      <div className="metrics">
        {rows.map(({ label, values: [a, b], signed }) => {
          if (a === null || b === null) return null;
          const largest = Math.max(1, Math.abs(a), Math.abs(b));
          const show = signed ? format.signed : format.number;
          return (
            <div key={label}>
              <b>{show(a)}</b>
              <span>{label}</span>
              <b>{show(b)}</b>
              <i>
                <u style={{ width: `${(100 * Math.abs(a)) / largest}%` }} />
              </i>
              <i>
                <u style={{ width: `${(100 * Math.abs(b)) / largest}%` }} />
              </i>
            </div>
          );
        })}
      </div>
      <p>
        {comparable && project.baseline ? (
          <Period
            from={format.dateTime(project.baseline[0])}
            to={format.dateTime(project.observedAt)}
          />
        ) : (
          m.compare.noSharedWindow
        )}
      </p>
      <div className="actions">
        <button type="button" className="button quiet" onClick={props.onOpenOther}>
          {m.compare.open(repositoryOf(other))}
        </button>
        <button type="button" className="button" onClick={props.onShare}>
          <Icon name="share" />
          {m.compare.share}
        </button>
      </div>
    </>
  );
}
