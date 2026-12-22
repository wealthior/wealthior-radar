import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { decodeFeed } from './domain/feed';
import { createI18n } from './i18n';
import { readSetting } from './services/storage';
import './styles/app.css';

const FEED_URL = './feed.json';

async function loadFeed() {
  const response = await fetch(FEED_URL, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`The feed answered with HTTP ${response.status}`);
  return decodeFeed(await response.json());
}

function LoadError() {
  const { m } = createI18n(readSetting('de', false) ? 'de' : 'en');
  return (
    <div className="empty">
      <h2>{m.boot.failed}</h2>
      <button type="button" className="primary" onClick={() => location.reload()}>
        {m.boot.reload}
      </button>
    </div>
  );
}

const container = document.getElementById('app');
if (!container) throw new Error('The page has no #app element');
const root = createRoot(container);

loadFeed().then(
  (feed) =>
    root.render(
      <StrictMode>
        <App feed={feed} />
      </StrictMode>,
    ),
  (error) => {
    console.error(error);
    root.render(<LoadError />);
  },
);
