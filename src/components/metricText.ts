import type { MeasuredProject } from '../domain/metrics';
import type { Metric } from '../domain/ranking';
import type { I18n } from '../i18n';

/** The value of a metric as shown next to a project name. */
export function formatMetric(
  project: MeasuredProject,
  metric: Metric,
  { m, format }: I18n,
): string {
  const value = project[metric];
  if (value === null) return m.metrics.notMeasured;
  if (metric === 'growthPercent') return format.percent(value);
  if (metric === 'starDelta') return format.signed(value);
  return format.number(value);
}
