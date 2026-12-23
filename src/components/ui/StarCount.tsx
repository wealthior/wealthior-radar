import { useI18n } from '../../i18n';
import { STAR_PATH } from './icons';

/** A star total with a drawn star, so it looks the same on every system. */
export function StarCount({ value }: { value: number }) {
  const { m, format } = useI18n();
  return (
    <span className="starCount">
      {format.number(value)}
      <svg width="12" height="12" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path d={STAR_PATH} />
      </svg>
      <span className="visuallyHidden">{m.metrics.stars}</span>
    </span>
  );
}
