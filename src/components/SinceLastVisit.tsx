import type { ReactNode } from 'react';
import type { MeasuredProject } from '../domain/metrics';
import { type Project, repositoryOf } from '../domain/project';
import type { VisitChanges } from '../domain/visit';
import { useI18n } from '../i18n';
import { Avatar } from './ui/Avatar';
import { Icon } from './ui/icons';

const SHOWN = 4;

interface SinceLastVisitProps {
  since: number;
  changes: VisitChanges;
  onOpen: (project: Project) => void;
  onDismiss: () => void;
}

/** One line for returning visitors that unfolds into what they missed. */
export function SinceLastVisit({ since, changes, onOpen, onDismiss }: SinceLastVisitProps) {
  const { m, format } = useI18n();
  const { arrivals, gains, releases } = changes;
  const news = [
    releases.length > 0 && m.visit.releases(releases.length),
    arrivals.length > 0 && m.visit.arrivals(arrivals.length),
    gains.length > 0 &&
      m.visit.gained(repositoryOf(gains[0]), format.signed(gains[0].starDelta ?? 0)),
  ].filter(Boolean);
  if (news.length === 0) return null;

  const change = (project: MeasuredProject) =>
    project.starDelta === null ? format.number(project.stars) : format.signed(project.starDelta);
  const list = <T extends Project>(
    title: string,
    projects: readonly T[],
    value: (project: T) => ReactNode,
  ) =>
    projects.length > 0 && (
      <section>
        <h3>{title}</h3>
        <div className="found">
          {projects.slice(0, SHOWN).map((project) => (
            <button type="button" key={project.id} onClick={() => onOpen(project)}>
              <Avatar project={project} />
              <b>{repositoryOf(project)}</b>
              <small>{value(project)}</small>
            </button>
          ))}
        </div>
      </section>
    );

  return (
    <div className="visit">
      <details>
        <summary>
          <Icon name="next" size={16} />
          <span>
            <strong>{m.visit.since(format.date(since))}</strong> {news.join(' · ')}
          </span>
        </summary>
        <div className="visitLists">
          {list(m.visit.releasesTitle, releases, (project) => project.release?.tagName)}
          {list(m.visit.gainsTitle, gains, change)}
          {list(m.visit.arrivalsTitle, arrivals, change)}
        </div>
      </details>
      <button
        type="button"
        className="iconButton"
        aria-label={m.visit.dismiss}
        title={m.visit.dismiss}
        onClick={onDismiss}
      >
        <Icon name="close" size={18} />
      </button>
    </div>
  );
}
