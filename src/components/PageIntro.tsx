import { HOUR, TIME_WINDOWS, type TimeWindow } from '../domain/metrics';
import { useI18n } from '../i18n';
import { Icon, XLogo } from './ui/icons';

/** After this long without a new observation the label says "Snapshot" instead of "Updated". */
const STALE_AFTER = 36 * HOUR;

interface PageIntroProps {
  title: string;
  /** What the view shows and how it ranks. */
  hint: string;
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
      <div className="introText">
        <h1>{props.title}</h1>
        <p>{props.hint}</p>
        <button type="button" className="stamp" onClick={props.onOpenMethodology}>
          <Icon name="clock" size={16} />
          {stale ? m.intro.snapshot : m.intro.updated} {format.dateTime(props.observedAt)}
          <span>{props.summary}</span>
        </button>
      </div>
      <div className="introActions">
        {props.window && (
          <div className="segment">
            {TIME_WINDOWS.map((window) => {
              const available = props.window?.isAvailable(window);
              return (
                <button
                  type="button"
                  key={window}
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
        <button type="button" className="button quiet" onClick={props.onOpenX}>
          <XLogo />
          {props.hasXCounts ? m.intro.xSignals : m.intro.connectX}
        </button>
        {props.showManageX && (
          <button type="button" className="button quiet" onClick={props.onManageX}>
            {m.intro.manageX}
          </button>
        )}
        <button type="button" className="button" onClick={props.onSearch}>
          <Icon name="search" />
          {m.intro.exploreGitHub}
        </button>
      </div>
    </section>
  );
}
