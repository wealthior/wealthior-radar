import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { decodeFeed } from './domain/feed';
import { createI18n } from './i18n';
import { initialLocale } from './state/usePreferences';
import './styles/index.css';

const FEED_URL = './feed.json';
/** A connection that hangs ends in the message with the reload button, not in an endless wait. */
const FEED_TIMEOUT_MS = 20_000;

async function loadFeed() {
  const response = await fetch(FEED_URL, {
    cache: 'no-cache',
    signal: AbortSignal.timeout(FEED_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`The feed answered with HTTP ${response.status}`);
  return decodeFeed(await response.json());
}

function LoadError() {
  const { m } = createI18n(initialLocale());
  return (
    <div className="empty">
      <h2>{m.boot.failed}</h2>
      <button type="button" className="button" onClick={() => location.reload()}>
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
