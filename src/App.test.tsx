// @vitest-environment jsdom
import './test/browser';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { decodeFeed } from './domain/feed';
import { feedJson, NOW, project } from './test/factories';

const feed = decodeFeed(
  feedJson([
    project({ id: 1, name: 'acme/rocket', stars: [1000, 1500], topics: ['llm'], language: 'Rust' }),
    project({ id: 2, name: 'acme/snail', stars: [40000, 40010], topics: ['react'] }),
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
    await user.click(screen.getByRole('button', { name: 'React' }));
    expect(leaders()).toEqual(['snail']);
    expect(location.hash).toBe('#topic=react');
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
    expect(location.hash).toBe('#project=acme%2Frocket');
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
    await user.click(screen.getByRole('button', { name: 'React' }));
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
