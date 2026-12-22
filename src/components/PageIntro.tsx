import { Clock3, Search } from 'lucide-react';
import { HOUR, TIME_WINDOWS, type TimeWindow } from '../domain/metrics';
import { useI18n } from '../i18n';
import { XLogo } from './ui/icons';

/** After this long without a new observation the label says "Snapshot" instead of "Updated". */
const STALE_AFTER = 36 * HOUR;

interface PageIntroProps {
  title: string;
  /** Time of the data on screen, in Unix seconds. */
  observedAt: number;
  summary: string;
  /** The window selector, shown on views that rank by change. */
  window?: {
    selected: TimeWindow;
    isAvailable: (window: TimeWindow) => boolean;
    onSelect: (window: TimeWindow) => void;
  };
  hasXCounts: boolean;
  showManageX: boolean;
  onOpenX: () => void;
  onManageX: () => void;
  onOpenMethodology: () => void;
  onSearch: () => void;
}

export function PageIntro(props: PageIntroProps) {
  const { m, format } = useI18n();
  const stale = props.observedAt < Date.now() / 1000 - STALE_AFTER;
  const windowLabel = (window: TimeWindow) =>
    window === 'all'
      ? m.intro.window.all
      : window === 1
        ? m.intro.window.day
        : m.intro.window.days(window);

  return (
    <section className="intro">
      <div>
        <h1>{props.title}</h1>
        <div className="dateLine">
          <button type="button" onClick={props.onOpenMethodology}>
            <Clock3 />
            {stale ? m.intro.snapshot : m.intro.updated} {format.dateTime(props.observedAt)}
          </button>
          <span className="dotSep">·</span>
          <span>{props.summary}</span>
        </div>
      </div>
      <div className="actions">
        {props.window && (
          <div className="segment">
            {TIME_WINDOWS.map((window) => {
              const available = props.window?.isAvailable(window);
              return (
                <button
                  type="button"
                  key={window}
                  className={window === props.window?.selected ? 'chosen' : ''}
                  aria-pressed={window === props.window?.selected}
                  disabled={!available}
                  title={available ? undefined : m.intro.windowUnavailable}
                  onClick={() => props.window?.onSelect(window)}
                >
                  {windowLabel(window)}
                </button>
              );
            })}
          </div>
        )}
        <button type="button" className="secondary" onClick={props.onOpenX}>
          <XLogo />
          {props.hasXCounts ? m.intro.xSignals : m.intro.connectX}
        </button>
        {props.showManageX && (
          <button type="button" className="secondary" onClick={props.onManageX}>
            {m.intro.manageX}
          </button>
        )}
        <button type="button" className="primary" onClick={props.onSearch}>
          <Search />
          {m.intro.exploreGitHub}
        </button>
      </div>
    </section>
  );
}
