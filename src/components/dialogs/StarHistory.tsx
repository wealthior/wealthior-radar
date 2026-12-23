import type { MeasuredProject } from '../../domain/metrics';
import { useI18n } from '../../i18n';

const LEFT = 10;
const RIGHT = 460;
const TOP = 14;
const BOTTOM = 99;

/** Map a value from one interval to another. A flat series sits in the middle. */
function scale(from: [number, number], to: [number, number]) {
  const span = from[1] - from[0];
  return (value: number) =>
    span === 0 ? (to[0] + to[1]) / 2 : to[0] + ((value - from[0]) / span) * (to[1] - to[0]);
}

/** Every retained observation of a project as a line. Nothing between the points is invented. */
export function StarHistory({ project }: { project: MeasuredProject }) {
  const { m, format } = useI18n();
  const points = project.history;
  if (points.length < 2) return <p className="muted">{m.history.firstReading}</p>;

  const stars = points.map((point) => point[1]);
  const x = scale([points[0][0], project.observedAt], [LEFT, RIGHT]);
  const y = scale([Math.min(...stars), Math.max(...stars)], [BOTTOM, TOP]);
  const line = points.map((point, index) => `${index ? 'L' : 'M'}${x(point[0])} ${y(point[1])}`);

  return (
    <div className="history">
      <div className="between">
        <strong>{m.history.title}</strong>
        <small>{m.history.observations(format.number(points.length))}</small>
      </div>
      <svg viewBox="0 0 470 116" role="img" aria-label={m.history.title}>
        {[TOP, (TOP + BOTTOM) / 2, BOTTOM].map((gridline) => (
          <path key={gridline} d={`M${LEFT} ${gridline}H${RIGHT}`} stroke="var(--border)" />
        ))}
        <path
          d={line.join('')}
          stroke="var(--mint)"
          fill="none"
          strokeWidth="2"
          // Two points are a comparison, not a trend.
          strokeDasharray={points.length < 3 ? '4 4' : 'none'}
        />
        {points.map((point) => (
          <circle
            key={point[0]}
            cx={x(point[0])}
            cy={y(point[1])}
            r={points.length > 18 ? 2 : 4}
            fill="var(--mint)"
          >
            <title>{`${format.dateTime(point[0])} · ${format.number(point[1])}`}</title>
          </circle>
        ))}
      </svg>
      <div className="between mono">
        <small>
          {format.date(points[0][0])} · {format.number(points[0][1])}
        </small>
        <small>
          {format.date(project.observedAt)} · {format.number(project.stars)}
        </small>
      </div>
    </div>
  );
}
