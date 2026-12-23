import { Activity, Share2 } from 'lucide-react';
import { HOUR, type MeasuredProject } from '../domain/metrics';
import { repositoryOf } from '../domain/project';
import { useI18n } from '../i18n';

/** One sentence about the leading project, as a shortcut to sharing it. */
export function InsightBar({ leader, onShare }: { leader: MeasuredProject; onShare: () => void }) {
  const { m, format } = useI18n();
  if (!leader.baseline) return null;
  const hours = Math.round((leader.observedAt - leader.baseline[0]) / HOUR);
  return (
    <button type="button" className="insight" onClick={onShare}>
      <Activity />
      <span>
        <b>{repositoryOf(leader)}</b>
        {m.insight.summary(
          format.signed(leader.starDelta ?? 0),
          format.signed(leader.forkDelta ?? 0),
          hours,
        )}
      </span>
      <span className="spacer" />
      <Share2 />
      <b>{m.insight.share}</b>
    </button>
  );
}
