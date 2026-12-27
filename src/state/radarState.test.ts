import { describe, expect, it } from 'vitest';
import { fromFragment, initialState, radarReducer, toFragment } from './radarState';

const start = initialState(1);

describe('radarReducer', () => {
  it('starts every view clean, ranked by its own metric', () => {
    const busy = radarReducer(
      { ...start, page: 3, dialog: 'search' },
      { type: 'set-filter', filter: { topic: 'llm' } },
    );
    const gems = radarReducer(busy, { type: 'show-view', view: 'gems' });
    expect(gems).toMatchObject({
      view: 'gems',
      filters: { topic: '', query: '' },
      sort: { key: 'growthPercent', ascending: false },
      page: 0,
      dialog: null,
    });
  });

  it('keeps the selected window when the view changes', () => {
    const week = radarReducer(start, { type: 'set-window', window: 7 });
    expect(radarReducer(week, { type: 'show-view', view: 'gems' }).window).toBe(7);
  });

  it('returns to the first page whenever the list changes', () => {
    const later = { ...start, page: 4 };
    expect(radarReducer(later, { type: 'set-filter', filter: { language: 'Go' } }).page).toBe(0);
    expect(radarReducer(later, { type: 'set-window', window: 7 }).page).toBe(0);
    expect(radarReducer(later, { type: 'sort-by', key: 'forks' }).page).toBe(0);
  });

  it('sorts numbers downwards and names upwards first, then reverses', () => {
    const byForks = radarReducer(start, { type: 'sort-by', key: 'forks' });
    expect(byForks.sort).toEqual({ key: 'forks', ascending: false });
    expect(radarReducer(byForks, { type: 'sort-by', key: 'forks' }).sort.ascending).toBe(true);
    expect(radarReducer(start, { type: 'sort-by', key: 'name' }).sort.ascending).toBe(true);
  });

  it('forgets the comparison partner when another project is opened', () => {
    const comparing = radarReducer(start, {
      type: 'open',
      dialog: 'compare',
      project: 'a/b',
      compareWith: 'c/d',
    });
    expect(radarReducer(comparing, { type: 'open', dialog: 'share-comparison' })).toMatchObject({
      project: 'a/b',
      compareWith: 'c/d',
    });
    expect(
      radarReducer(comparing, { type: 'open', dialog: 'details', project: 'e/f' }).compareWith,
    ).toBe('');
  });
});

describe('URL fragment', () => {
  it('is empty for the default view', () => {
    expect(toFragment(start, 1)).toBe('');
  });

  it('writes a project the way people write it, and still reads the escaped form', () => {
    const comparing = { ...start, dialog: 'compare', project: 'a/b', compareWith: 'c/d' } as const;
    expect(toFragment(comparing, 1)).toBe('project=a/b&compare=c/d');
    expect(fromFragment('#project=a%2Fb&compare=c%2Fd', 1)).toEqual(comparing);
    // A slash typed into the search box is part of the term, not of the address.
    const searching = { ...start, filters: { ...start.filters, query: 'a/b c&d' } };
    expect(fromFragment(toFragment(searching, 1), 1)).toEqual(searching);
  });

  it.each([
    [
      'a filtered view',
      {
        ...initialState(7, 'gems'),
        filters: { topic: 'llm', language: 'Rust', query: 'cli', ready: true },
      },
    ],
    ['a sorted table', { ...start, sort: { key: 'forks', ascending: true } }],
    ['an open project', { ...start, dialog: 'details', project: 'a/b' }],
    ['a comparison', { ...start, dialog: 'compare', project: 'a/b', compareWith: 'c/d' }],
  ] as const)('round-trips %s', (_, state) => {
    expect(fromFragment(toFragment(state, 1), 1)).toEqual(state);
  });

  it('opens links from before views had addresses', () => {
    expect(fromFragment('#project=a%2Fb&compare=c%2Fd', 1)).toMatchObject({
      view: 'discover',
      dialog: 'compare',
      project: 'a/b',
      compareWith: 'c/d',
    });
  });

  it('does not put search results or transient dialogs into the address', () => {
    expect(toFragment(initialState(1, 'search'), 1)).toBe('');
    expect(toFragment({ ...start, dialog: 'share', project: 'a/b' }, 1)).toBe('');
  });

  it('ignores anything it does not recognise', () => {
    const hostile =
      '#view=admin&topic=<script>&window=99&sort=__proto__&project=../../etc&compare=x';
    expect(fromFragment(hostile, 1)).toEqual(start);
  });
});
