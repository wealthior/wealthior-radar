import { Bookmark } from 'lucide-react';
import { createContext, useContext } from 'react';
import type { MeasuredProject } from '../domain/metrics';
import { useI18n } from '../i18n';

export interface Saving {
  isSaved: (project: MeasuredProject) => boolean;
  toggle: (project: MeasuredProject) => void;
  /** False while the watchlist is loading or a refresh is running. */
  enabled: boolean;
}

/** Save buttons appear in every list; the context spares each list three extra props. */
export const SavingContext = createContext<Saving>({
  isSaved: () => false,
  toggle: () => {},
  enabled: false,
});

export function SaveButton({ project }: { project: MeasuredProject }) {
  const { m } = useI18n();
  const { isSaved, toggle, enabled } = useContext(SavingContext);
  const saved = isSaved(project);
  const label = saved ? m.bookmark.remove(project.name) : m.bookmark.save(project.name);
  return (
    <button
      type="button"
      className={saved ? 'icon save marked' : 'icon save'}
      aria-label={label}
      aria-pressed={saved}
      title={label}
      disabled={!enabled}
      onClick={(event) => {
        // The button sits inside rows that open the project on click.
        event.stopPropagation();
        toggle(project);
      }}
    >
      <Bookmark fill={saved ? 'currentColor' : 'none'} />
    </button>
  );
}
