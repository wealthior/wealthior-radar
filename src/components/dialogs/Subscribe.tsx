import { ARRIVALS, ARRIVALS_BY_TOPIC, type Subscription, WEEKLY } from '../../domain/atom';
import { TOPICS } from '../../domain/topics';
import { useI18n } from '../../i18n';
import { CopyButton } from '../ui/CopyButton';
import { Icon } from '../ui/icons';

const addressOf = ({ path }: Subscription) => new URL(path, location.origin + location.pathname);

/** The Atom feeds of the site, and how to follow the releases of saved projects. */
export function Subscribe({ savedCount, onExport }: { savedCount: number; onExport: () => void }) {
  const { m } = useI18n();
  const row = (subscription: Subscription, title: string, hint?: string) => {
    const { href } = addressOf(subscription);
    return (
      <div className="feedRow" key={subscription.path}>
        <a href={href} target="_blank" rel="noreferrer">
          <strong>{title}</strong>
          {hint && <small>{hint}</small>}
        </a>
        <CopyButton text={href} label={m.share.copyLink} />
      </div>
    );
  };
  return (
    <>
      <p>{m.subscribe.intro}</p>
      <div className="feedRows">
        {row(WEEKLY, m.subscribe.weekly, m.subscribe.weeklyHint)}
        {row(ARRIVALS, m.subscribe.arrivals, m.subscribe.arrivalsHint)}
      </div>
      <h3>{m.subscribe.byTopic}</h3>
      <div className="feedRows">
        {ARRIVALS_BY_TOPIC.map((item) =>
          row(item, TOPICS.find((topic) => topic.id === item.topic)?.label ?? item.topic),
        )}
      </div>
      <h3>{m.subscribe.releases}</h3>
      <p>{m.subscribe.releasesText}</p>
      <div className="actions">
        <button
          type="button"
          className="button quiet"
          disabled={savedCount === 0}
          onClick={onExport}
        >
          <Icon name="download" />
          {m.subscribe.exportReleases(savedCount)}
        </button>
      </div>
    </>
  );
}
