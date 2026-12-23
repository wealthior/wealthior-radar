import { Bookmark, Gem, Globe, type LucideIcon, Moon, Radio, Search, Sun } from 'lucide-react';
import type { ViewId } from '../domain/ranking';
import { useI18n } from '../i18n';
import type { Theme } from '../state/usePreferences';
import { BrandMark } from './ui/icons';

const NAVIGATION: readonly { view: ViewId; icon: LucideIcon }[] = [
  { view: 'discover', icon: Radio },
  { view: 'gems', icon: Gem },
  { view: 'community', icon: Globe },
  { view: 'watchlist', icon: Bookmark },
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

export function Header(props: HeaderProps) {
  const { m, locale } = useI18n();
  const labels: Partial<Record<ViewId, string>> = m.nav;
  return (
    <header>
      <div className="shell bar">
        <button type="button" className="brand" onClick={() => props.onNavigate('discover')}>
          <BrandMark />
          <span>
            Wealthior <b>Radar</b>
          </span>
        </button>
        <nav>
          {NAVIGATION.map(({ view, icon: Icon }) => (
            <button
              type="button"
              key={view}
              aria-current={view === props.view ? 'page' : undefined}
              title={labels[view]}
              onClick={() => props.onNavigate(view)}
            >
              <Icon />
              <span>{labels[view]}</span>
              {view === 'watchlist' && props.savedCount > 0 && <em>{props.savedCount}</em>}
            </button>
          ))}
        </nav>
        <div className="tools">
          <button
            type="button"
            className="searchBtn"
            aria-label={m.nav.searchProjects}
            onClick={props.onSearch}
          >
            <Search />
            <span>{m.nav.search}</span>
            <kbd>⌘ K</kbd>
          </button>
          <button
            type="button"
            className="icon"
            aria-label={m.nav.switchLanguage}
            title={m.nav.switchLanguage}
            onClick={props.onToggleLocale}
          >
            {locale === 'de' ? 'EN' : 'DE'}
          </button>
          <button
            type="button"
            className="icon"
            aria-label={m.nav.switchTheme}
            onClick={props.onToggleTheme}
          >
            {props.theme === 'light' ? <Moon /> : <Sun />}
          </button>
        </div>
      </div>
    </header>
  );
}
