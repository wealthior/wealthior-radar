import type { Feed } from '../../domain/feed';
import { useI18n } from '../../i18n';
import { REPOSITORY_URL } from '../Footer';
import { Icon } from '../ui/icons';

interface MethodologyProps {
  feed: Feed;
  /** How many projects currently have a baseline for the selected window. */
  comparable: number;
  onOpenLeftOut: () => void;
}

/** The short version of docs/methodology.md, where people look at the numbers. */
export function Methodology({ feed, comparable, onOpenLeftOut }: MethodologyProps) {
  const { m, format } = useI18n();
  return (
    <>
      <h3>{m.methodology.radarTitle}</h3>
      <p>{m.methodology.radarText}</p>
      <h3>{m.methodology.changeTitle}</h3>
      <p>{m.methodology.changeText}</p>
      <small>
        GitHub · {format.dateTime(feed.observedAt)} ·{' '}
        {m.methodology.comparable(comparable, feed.projects.length)}
      </small>
      <h3>{m.methodology.sampleTitle}</h3>
      <p>{m.methodology.sampleText}</p>
      <div className="actions">
        <button type="button" className="textlink" onClick={onOpenLeftOut}>
          {m.methodology.showLeftOut(feed.excluded.length)}
        </button>
      </div>
      <p>{m.methodology.hackerNewsText}</p>
      <small>
        Hacker News · {feed.storiesAt ? format.dateTime(feed.storiesAt) : m.methodology.unavailable}
      </small>
      <h3>{m.methodology.privacyTitle}</h3>
      <p>{m.methodology.privacyText}</p>
      <div className="actions">
        <a
          className="textlink"
          href={`${REPOSITORY_URL}/blob/main/docs/methodology.md`}
          target="_blank"
          rel="noreferrer"
        >
          {m.methodology.fullMethod}
          <Icon name="external" size={14} />
        </a>
        <a className="textlink" href="./radar_x.txt" target="_blank" rel="noreferrer">
          {m.methodology.xSource}
          <Icon name="external" size={14} />
        </a>
      </div>
    </>
  );
}
