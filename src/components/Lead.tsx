import { HOUR, type MeasuredProject, TIME_WINDOWS, type TimeWindow } from '../domain/metrics';
import { ownerOf, repositoryOf } from '../domain/project';
import type { Metric } from '../domain/ranking';
import { useI18n } from '../i18n';
import { Avatar } from './ui/Avatar';
import { CountUp } from './ui/CountUp';
import { Icon } from './ui/icons';
import { StarCount } from './ui/StarCount';

/** After this long without a new observation the label says "Snapshot" instead of "Updated". */
const STALE_AFTER = 36 * HOUR;

interface LeadProps {
  /** Name of the view. */
  title: string;
  /** What the view shows and how it ranks. Shown when there is no leader to report. */
  hint: string;
  /** Time of the data on screen, in Unix seconds. */
  observedAt: number;
  summary: string;
  /** The project at the top of the ranking, which the headline is about. */
  leader?: MeasuredProject;
  metric: Metric;
  /** The period the leader's change was measured over, named in the headline. */
  period?: TimeWindow;
  /** The window selector, for views that let the visitor choose the period. */
  window?: {
    selected: TimeWindow;
    isAvailable: (window: TimeWindow) => boolean;
    onSelect: (window: TimeWindow) => void;
  };
  onOpenLeader: () => void;
  onShare: () => void;
  onOpenMethodology: () => void;
}

/** The news of the view in one sentence: who leads, and by how much. */
export function Lead(props: LeadProps) {
  const { m, format } = useI18n();
  const { leader, metric } = props;
  const stale = props.observedAt < Date.now() / 1000 - STALE_AFTER;
  const windowLabel = (window: TimeWindow) =>
    window === 'all'
      ? m.intro.window.all
      : window === 1
        ? m.intro.window.day
        : m.intro.window.days(window);

  const value = leader?.[metric] ?? null;
  // A change needs its period to mean something; a total does not.
  const period =
    (metric === 'starDelta' || metric === 'growthPercent') && props.period !== undefined
      ? props.period === 'all'
        ? m.lead.period.all
        : props.period === 1
          ? m.lead.period.day
          : m.lead.period.days(props.period)
      : '';
  const formatValue = (amount: number) =>
    metric === 'growthPercent'
      ? format.percent(amount)
      : metric === 'starDelta'
        ? format.signed(amount)
        : format.number(amount);

  return (
    <section className="lead">
      <p className="kicker">{props.title}</p>
      {leader && value !== null ? (
        <>
          <h1>
            {repositoryOf(leader)} {m.lead.leads}{' '}
            {/* The final figure reserves the width, so the line does not reflow while it counts. */}
            <em data-final={formatValue(value)}>
              <span>
                <CountUp value={value} format={formatValue} />
              </span>
            </em>{' '}
            {m.lead.unit[metric](value)}
            {period && ` ${period}`}.
          </h1>
          <button type="button" className="leadProject" onClick={props.onOpenLeader}>
            <Avatar project={leader} large />
            <span>
              <strong>
                {ownerOf(leader)}
                {leader.language && ` · ${leader.language}`} · <StarCount value={leader.stars} />
              </strong>
              {leader.description && <small dir="auto">{leader.description}</small>}
            </span>
          </button>
        </>
      ) : (
        <>
          <h1>{props.title}</h1>
          <p>{props.hint}</p>
        </>
      )}
      <div className="leadActions">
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
        {leader?.baseline && (
          <button type="button" className="button" onClick={props.onShare}>
            <Icon name="share" />
            {m.lead.share}
          </button>
        )}
      </div>
      <button type="button" className="stamp" onClick={props.onOpenMethodology}>
        <Icon name="clock" size={16} />
        {stale ? m.intro.snapshot : m.intro.updated} {format.dateTime(props.observedAt)}
        <span>{props.summary}</span>
      </button>
    </section>
  );
}
