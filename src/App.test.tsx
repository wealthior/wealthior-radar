// @vitest-environment jsdom
import './test/browser';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { decodeFeed } from './domain/feed';
import { DAY } from './domain/metrics';
import { feedJson, NOW, project } from './test/factories';

const feed = decodeFeed(
  feedJson([
    project({ id: 1, name: 'acme/rocket', stars: [1000, 1500], topics: ['llm'], language: 'Rust' }),
    project({ id: 2, name: 'acme/snail', stars: [40000, 40010], topics: ['cli'] }),
    project({ id: 3, name: 'tiny/gem', stars: [50, 100], topics: ['llm'] }),
    project({
      id: 4,
      name: 'new/arrival',
      stars: [300],
      stories: [{ id: '77', points: 120, comments: 9, time: NOW }],
    }),
  ]),
);

const headline = () => screen.getByRole('heading', { level: 1 }).textContent;

/** The names in the ranking, from first place down. */
const leaders = () =>
  within(
    screen
      .getByRole('heading', { name: /top movers|aufsteiger/i, hidden: true })
      .closest('section') as HTMLElement,
  )
    .queryAllByRole('button', { hidden: true })
    .map((button) => button.querySelector('strong')?.textContent);

describe('App', () => {
  it('ranks tracked projects by net stars and counts what cannot be compared yet', () => {
    render(<App feed={feed} />);
    expect(headline()).toBe('rocket leads with +500 stars in 24 hours.');
    expect(screen.getByText('Trending repositories')).toBeTruthy();
    expect(leaders()).toEqual(['rocket', 'gem', 'snail']);
    expect(screen.getByText('3 measured · 1 pending')).toBeTruthy();
  });

  it('shows small projects by relative growth under Hidden gems', async () => {
    const user = userEvent.setup();
    render(<App feed={feed} />);
    await user.click(screen.getByRole('button', { name: 'Hidden gems' }));
    expect(leaders()).toEqual(['gem']);
    expect(location.hash).toBe('#view=gems');
  });

  it('filters by topic and reflects it in the address', async () => {
    const user = userEvent.setup();
    render(<App feed={feed} />);
    await user.click(screen.getByRole('button', { name: 'CLI' }));
    expect(leaders()).toEqual(['snail']);
    expect(location.hash).toBe('#topic=cli');
  });

  it('opens the view a link points to', () => {
    history.replaceState(null, '', '/#view=community');
    render(<App feed={feed} />);
    expect(headline()).toBe('arrival leads with 120 points on Hacker News.');
    expect(screen.getByRole('table').querySelectorAll('tbody tr')).toHaveLength(1);
  });

  it('opens a project from the table and shows its numbers', async () => {
    const user = userEvent.setup();
    render(<App feed={feed} />);
    await user.click(within(screen.getByRole('table')).getByRole('button', { name: /^rocket/ }));
    const dialog = screen.getByRole('dialog', { name: 'acme/rocket' });
    expect(within(dialog).getByText('+500')).toBeTruthy();
    expect(location.hash).toBe('#project=acme/rocket');
  });

  it('ignores a link to a project that is no longer tracked', () => {
    history.replaceState(null, '', '/#project=gone/away');
    render(<App feed={feed} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('switches to German and remembers it', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App feed={feed} />);
    await user.click(screen.getByRole('button', { name: 'Auf Deutsch wechseln' }));
    expect(headline()).toBe('rocket führt mit +500 Stars in 24 Stunden.');
    expect(document.documentElement.lang).toBe('de');
    unmount();
    render(<App feed={feed} />);
    expect(headline()).toBe('rocket führt mit +500 Stars in 24 Stunden.');
  });

  it('returns to all topics from the topic filter', async () => {
    const user = userEvent.setup();
    render(<App feed={feed} />);
    await user.click(screen.getByRole('button', { name: 'CLI' }));
    expect(leaders()).toEqual(['snail']);
    await user.click(screen.getByRole('button', { name: 'All topics' }));
    expect(leaders()).toEqual(['rocket', 'gem', 'snail']);
    expect(location.hash).toBe('');
  });

  it('shows the leader in the inspector until another project is picked', async () => {
    const user = userEvent.setup();
    render(<App feed={feed} />);
    const inspector = () => screen.getByRole('heading', { level: 2, name: /^(rocket|gem|snail)$/ });
    expect(inspector().textContent).toBe('rocket');
    expect(screen.getByText('Rank 1 of 3')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Next project' }));
    expect(inspector().textContent).toBe('gem');
    expect(screen.getByRole('link', { name: /Open on GitHub/ })).toHaveProperty(
      'href',
      'https://github.com/tiny/gem',
    );
    await user.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(inspector().textContent).toBe('snail');
  });

  it('switches the stage to the mountain range and remembers it', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App feed={feed} />);
    await user.click(screen.getByRole('button', { name: 'Peaks' }));
    expect(screen.getByText(/Every summit is a project/)).toBeTruthy();
    unmount();
    render(<App feed={feed} />);
    expect(screen.getByRole('button', { name: 'Peaks' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('lists recent arrivals under New', async () => {
    const user = userEvent.setup();
    const mixed = decodeFeed(
      feedJson([
        project({ id: 1, name: 'old/hand', stars: [100, 200, 300, 400, 900] }),
        project({ id: 2, name: 'fresh/face', stars: [100, 160] }),
      ]),
    );
    render(<App feed={mixed} />);
    await user.click(screen.getAllByRole('button', { name: 'New' })[0]);
    expect(headline()).toBe('face leads with +60 stars since tracking began.');
    expect(
      within(screen.getByRole('table'))
        .getAllByRole('row')
        .slice(1)
        .map((row) => row.querySelector('strong')?.textContent),
    ).toEqual(['face']);
    expect(location.hash).toBe('#view=new');
  });

  it('leads back from sharing to the project it came from', async () => {
    const user = userEvent.setup();
    render(<App feed={feed} />);
    await user.click(within(screen.getByRole('table')).getByRole('button', { name: /^rocket/ }));
    const dialog = () => within(screen.getByRole('dialog'));
    await user.click(dialog().getByRole('button', { name: 'Share' }));
    expect(dialog().getByRole('heading', { level: 2 })).toHaveProperty(
      'textContent',
      'Share project',
    );
    await user.click(dialog().getByRole('button', { name: 'Back' }));
    expect(dialog().getByRole('heading', { level: 2 })).toHaveProperty(
      'textContent',
      'acme/rocket',
    );
  });

  it('puts the cursor in the search field when the palette opens', async () => {
    const user = userEvent.setup();
    render(<App feed={feed} />);
    await user.keyboard('{Control>}k{/Control}');
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Keyword' }));
  });

  it('greets a first visit without a comparison and a later one with what changed', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App feed={feed} />);
    expect(screen.queryByText(/Since your last visit/)).toBeNull();
    unmount();

    const later = decodeFeed({
      ...feedJson([
        project({ id: 1, name: 'acme/rocket', stars: [1000, 1500, 1800] }),
        project({ id: 9, name: 'fresh/face', stars: [70] }),
      ]),
    });
    // The first visit saw the reading from a day before.
    localStorage.setItem('wr3:visit', JSON.stringify({ seen: NOW - DAY, since: null }));
    const second = render(<App feed={later} />);
    const summary = () => screen.queryByText(/Since your last visit/)?.closest('summary');
    expect(summary()?.textContent).toContain('1 new project · rocket gained most with +300 stars');
    second.unmount();

    // Reloading shows the same comparison again, until it is dismissed.
    render(<App feed={later} />);
    expect(summary()?.textContent).toContain('1 new project');
    await user.click(screen.getByRole('button', { name: 'Hide what changed' }));
    expect(summary()).toBeUndefined();
  });

  it('filters for projects that are ready to try', async () => {
    const user = userEvent.setup();
    const pushedOn = new Date(NOW * 1000).toISOString().slice(0, 10);
    const release = { tagName: 'v3.1.0', publishedAt: '2027-01-10T00:00:00Z' };
    const mixed = decodeFeed(
      feedJson([
        project({ id: 1, name: 'a/released', pushedOn, release }),
        project({ id: 2, name: 'a/bare', pushedOn }),
      ]),
    );
    render(<App feed={mixed} />);
    const row = within(screen.getByRole('table')).getByRole('row', { name: /released/ });
    expect(row.textContent).toContain('todayv3.1.0 · MIT');
    await user.click(screen.getByRole('button', { name: 'Ready to try' }));
    expect(leaders()).toEqual(['released']);
    expect(location.hash).toBe('#ready=1');
  });

  it('offers the feeds with absolute addresses', async () => {
    const user = userEvent.setup();
    render(<App feed={feed} />);
    await user.click(screen.getAllByRole('button', { name: 'Subscribe' })[0]);
    const dialog = within(screen.getByRole('dialog', { name: 'Subscribe' }));
    expect(dialog.getByRole('link', { name: /The week on GitHub/ })).toHaveProperty(
      'href',
      `${location.origin}/feeds/weekly.xml`,
    );
    expect(dialog.getByRole('button', { name: 'Save a project first' })).toHaveProperty(
      'disabled',
      true,
    );
  });

  it('names what was left out, with the reason and without a link to it', async () => {
    const user = userEvent.setup();
    const entry = { uid: 7, name: 'paid/stars', at: NOW, stars: 394, forks: 0 };
    const why = [['search-topics', 'install-acme-v5']];
    render(<App feed={decodeFeed(feedJson(undefined, [{ ...entry, why }]))} />);
    await user.click(screen.getByRole('button', { name: 'Left out' }));

    const dialog = within(screen.getByRole('dialog', { name: 'Left out' }));
    const item = dialog.getByRole('listitem');
    expect(item.textContent).toContain('paid/stars');
    expect(item.textContent).toContain('search queries: install-acme-v5');
    expect(item.textContent).toContain('394 stars, 0 forks');
    expect(within(item).queryByRole('link')).toBeNull();
    for (const link of dialog.getAllByRole('link'))
      expect(link.getAttribute('href')).not.toContain('paid/stars');
    expect(location.hash).toBe('#show=left-out');
  });

  it('says so when nothing was left out yet', () => {
    location.hash = '#show=left-out';
    render(<App feed={feed} />);
    const dialog = within(screen.getByRole('dialog', { name: 'Left out' }));
    expect(dialog.getByText(/next daily search/)).toBeTruthy();
  });

  it('finds tracked projects from the search dialog', async () => {
    const user = userEvent.setup();
    render(<App feed={feed} />);
    await user.keyboard('{Control>}k{/Control}');
    await user.type(screen.getByRole('textbox', { name: 'Keyword' }), 'rust{Enter}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(leaders()).toEqual(['rocket']);
    expect(location.hash).toBe('#q=rust');
  });
});
