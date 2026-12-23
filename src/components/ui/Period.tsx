import { useI18n } from '../../i18n';
import { Icon } from './icons';

/** A measured period: start, an arrow, end. Screen readers hear a word instead of the arrow. */
export function Period({ from, to }: { from: string; to: string }) {
  const { m } = useI18n();
  return (
    <span className="period">
      {from}
      <Icon name="forward" size={13} />
      <span className="visuallyHidden">{m.until}</span>
      {to}
    </span>
  );
}
