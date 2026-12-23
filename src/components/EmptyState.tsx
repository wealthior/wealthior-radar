import { Radio } from 'lucide-react';
import { useI18n } from '../i18n';

export function EmptyState({
  emptyWatchlist,
  onReset,
}: {
  emptyWatchlist: boolean;
  onReset: () => void;
}) {
  const { m } = useI18n();
  return (
    <div className="empty">
      <Radio />
      <h2>{emptyWatchlist ? m.empty.watchlistTitle : m.empty.noMatchTitle}</h2>
      <p>{emptyWatchlist ? m.empty.watchlistHint : m.empty.noMatchHint}</p>
      <button type="button" className="primary" onClick={onReset}>
        {m.empty.browseAll}
      </button>
    </div>
  );
}
