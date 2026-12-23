import type { MeasuredProject, TimeWindow } from '../domain/metrics';
import { ownerOf, repositoryOf } from '../domain/project';
import type { Metric } from '../domain/ranking';
import { useI18n } from '../i18n';
import { formatMetric } from './metricText';
import { Avatar } from './ui/Avatar';
import { Icon } from './ui/icons';
import { Period } from './ui/Period';

interface HeadlineProps {
  leader: MeasuredProject;
  metric: Metric;
  window: TimeWindow;
  onOpen: () => void;
  onShare: () => void;
}

/** The one thing to take away from the page: who moved most, and by how much. */
export function Headline({ leader, metric, window, onOpen, onShare }: HeadlineProps) {
  const i18n = useI18n();
  const { m, format } = i18n;
  if (!leader.baseline) return null;
  const title =
    window === 'all'
      ? m.insight.title.all
      : window === 1
        ? m.insight.title.day
        : m.insight.title.days(window);

  return (
    <section className="headline">
      <div className="headlineText">
        <p>{title}</p>
        <button type="button" className="headlineProject" onClick={onOpen}>
          <Avatar project={leader} large />
          <span>
            <strong>{repositoryOf(leader)}</strong>
            <small>{ownerOf(leader)}</small>
          </span>
        </button>
      </div>
      <div className="headlineFigure">
        <b className="mono">{formatMetric(leader, metric, i18n)}</b>
        <span>
          {m.metrics[metric]}
          {leader.forkDelta !== null && ` · ${m.insight.forks(format.signed(leader.forkDelta))}`}
        </span>
        <small className="mono">
          <Period
            from={format.dateTime(leader.baseline[0])}
            to={format.dateTime(leader.observedAt)}
          />
        </small>
      </div>
      <button type="button" className="button onBrand" onClick={onShare}>
        <Icon name="share" />
        {m.insight.share}
      </button>
    </section>
  );
}
