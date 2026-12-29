import { useI18n } from '../i18n';
import { Icon } from './ui/icons';

export const REPOSITORY_URL = 'https://github.com/wealthior/wealthior-radar';
const LABS_URL = 'https://www.wealthiorlabs.ch';
const FEED_URL = './feed.json';

interface FooterProps {
  onOpenMethodology: () => void;
  onSubscribe: () => void;
  onOpenLeftOut: () => void;
}

export function Footer({ onOpenMethodology, onSubscribe, onOpenLeftOut }: FooterProps) {
  const { m } = useI18n();
  return (
    <footer className="foot">
      <a href={LABS_URL} target="_blank" rel="noreferrer">
        Wealthior Labs <Icon name="external" size={16} />
      </a>
      <a href={REPOSITORY_URL} target="_blank" rel="noreferrer">
        GitHub <Icon name="external" size={16} />
      </a>
      <a href={FEED_URL} target="_blank" rel="noreferrer">
        {m.footer.data} <Icon name="external" size={16} />
      </a>
      <button type="button" onClick={onSubscribe}>
        {m.nav.subscribe}
      </button>
      <button type="button" onClick={onOpenLeftOut}>
        {m.footer.leftOut}
      </button>
      <button type="button" onClick={onOpenMethodology}>
        {m.footer.sources}
      </button>
    </footer>
  );
}
