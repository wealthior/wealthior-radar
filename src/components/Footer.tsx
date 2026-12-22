import { ArrowUpRight } from 'lucide-react';
import { useI18n } from '../i18n';

export const REPOSITORY_URL = 'https://github.com/wealthior/wealthior-radar';
const LABS_URL = 'https://www.wealthiorlabs.ch';

export function Footer({ onOpenMethodology }: { onOpenMethodology: () => void }) {
  const { m } = useI18n();
  return (
    <footer>
      <a href={LABS_URL} target="_blank" rel="noreferrer">
        Wealthior Labs <ArrowUpRight />
      </a>
      <a href={REPOSITORY_URL} target="_blank" rel="noreferrer">
        GitHub <ArrowUpRight />
      </a>
      <button type="button" onClick={onOpenMethodology}>
        {m.footer.sources}
      </button>
    </footer>
  );
}
