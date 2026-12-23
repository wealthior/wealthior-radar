import { describe, expect, it } from 'vitest';
import { hackerNewsSearchUrl, xSearchUrl } from './links';

describe('links', () => {
  it('opens an ordinary X search page, not the API', () => {
    const url = new URL(xSearchUrl({ name: 'a/b' }));
    expect(url.origin + url.pathname).toBe('https://x.com/search');
    expect(url.searchParams.get('q')).toBe('url:"https://github.com/a/b" -is:retweet');
  });

  it('searches Hacker News for links to the repository', () => {
    expect(new URL(hackerNewsSearchUrl({ name: 'a/b' })).searchParams.get('query')).toBe(
      'github.com/a/b',
    );
  });
});
