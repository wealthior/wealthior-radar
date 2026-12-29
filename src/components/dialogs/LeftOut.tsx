import type { Exclusion } from '../../domain/exclusions';
import { useI18n } from '../../i18n';
import { REPOSITORY_URL } from '../Footer';
import { Icon } from '../ui/icons';

/**
 * What the rules kept out, and why. The names are not links on purpose: some of
 * these pages exist to lead visitors to a download, and Radar should not help.
 */
export function LeftOut({ excluded }: { excluded: readonly Exclusion[] }) {
  const { m, format } = useI18n();
  return (
    <>
      <p>{m.leftOut.intro}</p>
      <p>{m.leftOut.noLinks}</p>
      {excluded.length === 0 ? (
        <p>{m.leftOut.empty}</p>
      ) : (
        <ul className="leftOut">
          {excluded.map((entry) => (
            <li key={entry.id}>
              <strong>{entry.name}</strong>
              {entry.reasons.map(({ rule, found }) => (
                <span key={rule}>
                  {m.leftOut.rules[rule]}
                  {found && (
                    <>
                      : <q>{found}</q>
                    </>
                  )}
                </span>
              ))}
              <small>
                {m.leftOut.counters(entry.stars, entry.forks, format.number)} ·{' '}
                {m.leftOut.checked(format.date(entry.checkedAt))}
              </small>
            </li>
          ))}
        </ul>
      )}
      <div className="actions">
        <a
          className="textlink"
          href={`${REPOSITORY_URL}/blob/main/docs/methodology.md#what-is-kept-out`}
          target="_blank"
          rel="noreferrer"
        >
          {m.leftOut.allRules}
          <Icon name="external" size={14} />
        </a>
        <a
          className="textlink"
          href={`${REPOSITORY_URL}/issues/new?template=data.yml`}
          target="_blank"
          rel="noreferrer"
        >
          {m.leftOut.report}
          <Icon name="external" size={14} />
        </a>
      </div>
    </>
  );
}
