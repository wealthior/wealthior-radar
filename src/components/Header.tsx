import type { ViewId } from '../domain/ranking';
import { useI18n } from '../i18n';
import type { Theme } from '../state/usePreferences';
import { BrandMark, Icon, type IconName } from './ui/icons';

const NAVIGATION: readonly { view: ViewId; icon: IconName }[] = [
  { view: 'discover', icon: 'radar' },
  { view: 'gems', icon: 'gem' },
  { view: 'new', icon: 'spark' },
  { view: 'community', icon: 'discussion' },
  { view: 'watchlist', icon: 'bookmark' },
];

interface HeaderProps {
  view: ViewId;
  savedCount: number;
  theme: Theme;
  onNavigate: (view: ViewId) => void;
  onSearch: () => void;
  onToggleLocale: () => void;
  onToggleTheme: () => void;
}

/**
 * The header, and the same navigation as a tab bar at the bottom of small
 * screens, where the thumb is and five labels do not fit next to the logo.
 */
/** The search shortcut as the visitor's keyboard labels it. */
const SHORTCUT = /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘ K' : 'Ctrl K';

export function Header(props: HeaderProps) {
  const { m, locale } = useI18n();
  const labels: Partial<Record<ViewId, string>> = m.nav;

  // The tab bar has room for one short word per view.
  const short: Partial<Record<ViewId, string>> = { ...labels, gems: m.nav.gemsShort };

  const links = (withIcons: boolean) =>
    NAVIGATION.map(({ view, icon }) => (
      <button
        type="button"
        key={view}
        aria-current={view === props.view ? 'page' : undefined}
        onClick={() => props.onNavigate(view)}
      >
        {withIcons && <Icon name={icon} />}
        <span>{(withIcons ? short : labels)[view]}</span>
        {view === 'watchlist' && props.savedCount > 0 && <em>{props.savedCount}</em>}
      </button>
    ));

  return (
    <>
      <header className="top">
        <div className="shell topBar">
          <button type="button" className="brand" onClick={() => props.onNavigate('discover')}>
            <BrandMark />
            <span>
              Wealthior <b>Radar</b>
            </span>
          </button>
          <nav className="topNav">{links(false)}</nav>
          <div className="topTools">
            <button type="button" className="searchButton" onClick={props.onSearch}>
              <Icon name="search" />
              <span>{m.nav.searchProjects}</span>
              <kbd>{SHORTCUT}</kbd>
            </button>
            <button
              type="button"
              className="iconButton"
              aria-label={m.nav.switchLanguage}
              title={m.nav.switchLanguage}
              onClick={props.onToggleLocale}
            >
              {locale === 'de' ? 'EN' : 'DE'}
            </button>
            <button
              type="button"
              className="iconButton"
              aria-label={m.nav.switchTheme}
              title={m.nav.switchTheme}
              onClick={props.onToggleTheme}
            >
              <Icon name={props.theme === 'light' ? 'moon' : 'sun'} />
            </button>
          </div>
        </div>
      </header>
      <nav className="tabBar">{links(true)}</nav>
    </>
  );
}
