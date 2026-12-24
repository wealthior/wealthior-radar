import { type MeasuredProject, TIME_WINDOWS, type TimeWindow } from '../domain/metrics';
import { repositoryOf } from '../domain/project';
import type { Metric } from '../domain/ranking';
import { useI18n } from '../i18n';
import type { Scene } from './radar/Stage';
import { CountUp } from './ui/CountUp';
import { Icon } from './ui/icons';

interface LeadProps {
  /** Name of the view. */
  title: string;
  /** What the view shows and how it ranks. Shown when there is no leader to report. */
  hint: string;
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
  /** The switch between radar and mountain range, where there is a ranking to show. */
  scene?: { selected: Scene; onSelect: (scene: Scene) => void };
  onShare?: () => void;
}

/** The news of the view in one sentence: who leads, and by how much. */
export function Lead(props: LeadProps) {
  const { m, format } = useI18n();
  const { leader, metric, scene } = props;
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
      <div className="leadText">
        <p className="kicker">
          <span>{props.title}</span>
          <span>{props.summary}</span>
        </p>
        {leader && value !== null ? (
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
        ) : (
          <>
            <h1>{props.title}</h1>
            <p>{props.hint}</p>
          </>
        )}
      </div>
      <div className="leadControls">
        <div>
          {scene && (
            // biome-ignore lint/a11y/useSemanticElements: a pair of toggle buttons, not a form group
            <div className="segment scene" role="group" aria-label={m.scene.label}>
              {(['radar', 'peaks'] as const).map((id) => (
                <button
                  type="button"
                  key={id}
                  aria-label={m.scene[id]}
                  aria-pressed={scene.selected === id}
                  onClick={() => scene.onSelect(id)}
                >
                  <Icon name={id} size={18} />
                  <span>{m.scene[id]}</span>
                </button>
              ))}
            </div>
          )}
          {props.onShare && (
            <button type="button" className="button quiet" onClick={props.onShare}>
              <Icon name="share" size={18} />
              {m.lead.share}
            </button>
          )}
        </div>
        {props.window && (
          // biome-ignore lint/a11y/useSemanticElements: a set of toggle buttons, not a form group
          <div className="segment" role="group" aria-label={m.lead.windowLabel}>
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
      </div>
    </section>
  );
}
