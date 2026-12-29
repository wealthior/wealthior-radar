import { TIME_WINDOWS, type TimeWindow } from '../domain/metrics';
import { isRepositoryName } from '../domain/project';
import { type Filters, SORT_KEYS, type SortKey, VIEW_METRIC, type ViewId } from '../domain/ranking';
import { isTopicId } from '../domain/topics';

export type DialogId =
  | 'details'
  | 'compare'
  | 'share'
  | 'share-comparison'
  | 'x'
  | 'search'
  | 'methodology'
  | 'subscribe'
  | 'left-out';

export interface RadarState {
  view: ViewId;
  filters: Filters;
  window: TimeWindow;
  sort: { key: SortKey; ascending: boolean };
  page: number;
  dialog: DialogId | null;
  /** Name of the project the open dialog is about. */
  project: string;
  /** Name of the project it is compared with. Empty means the closest in size. */
  compareWith: string;
}

export type RadarAction =
  | { type: 'show-view'; view: ViewId; query?: string }
  | { type: 'set-filter'; filter: Partial<Filters> }
  | { type: 'set-window'; window: TimeWindow }
  | { type: 'sort-by'; key: SortKey }
  | { type: 'go-to-page'; page: number }
  | { type: 'open'; dialog: DialogId; project?: string; compareWith?: string }
  | { type: 'compare-with'; project: string }
  | { type: 'close' }
  | { type: 'restore'; state: RadarState };

const NO_FILTERS: Filters = { topic: '', language: '', query: '', ready: false };

export function initialState(window: TimeWindow, view: ViewId = 'discover'): RadarState {
  return {
    view,
    filters: NO_FILTERS,
    window,
    sort: { key: VIEW_METRIC[view], ascending: false },
    page: 0,
    dialog: null,
    project: '',
    compareWith: '',
  };
}

export function radarReducer(state: RadarState, action: RadarAction): RadarState {
  switch (action.type) {
    case 'show-view':
      return {
        ...initialState(state.window, action.view),
        filters: { ...NO_FILTERS, query: action.query ?? '' },
      };
    case 'set-filter':
      return { ...state, filters: { ...state.filters, ...action.filter }, page: 0 };
    case 'set-window':
      return { ...state, window: action.window, page: 0 };
    case 'sort-by': {
      // A second click reverses the order. Names start A to Z, numbers start with the largest.
      const ascending =
        state.sort.key === action.key ? !state.sort.ascending : action.key === 'name';
      return { ...state, sort: { key: action.key, ascending }, page: 0 };
    }
    case 'go-to-page':
      return { ...state, page: Math.max(0, action.page) };
    case 'open':
      return {
        ...state,
        dialog: action.dialog,
        project: action.project ?? state.project,
        compareWith: action.project === undefined ? state.compareWith : (action.compareWith ?? ''),
      };
    case 'compare-with':
      return { ...state, compareWith: action.project };
    case 'close':
      return { ...state, dialog: null };
    case 'restore':
      return action.state;
  }
}

/**
 * The part of the state that makes a view worth linking to lives in the URL
 * fragment, so the address bar is always a link to what is on screen.
 * Defaults are left out to keep plain links plain.
 */
export function toFragment(state: RadarState, defaultWindow: TimeWindow): string {
  const fallback = initialState(state.window, state.view);
  const params = new URLSearchParams();
  // Search results come from a live GitHub query and cannot be linked to.
  if (state.view !== 'discover' && state.view !== 'search') params.set('view', state.view);
  if (state.filters.topic) params.set('topic', state.filters.topic);
  if (state.filters.language) params.set('language', state.filters.language);
  if (state.filters.query) params.set('q', state.filters.query);
  if (state.filters.ready) params.set('ready', '1');
  const usesWindow = state.view === 'discover' || state.view === 'gems';
  if (usesWindow && state.window !== defaultWindow) params.set('window', String(state.window));
  if (state.sort.key !== fallback.sort.key || state.sort.ascending)
    params.set('sort', (state.sort.ascending ? '' : '-') + state.sort.key);
  if (state.project && (state.dialog === 'details' || state.dialog === 'compare')) {
    params.set('project', state.project);
    if (state.dialog === 'compare' && state.compareWith) params.set('compare', state.compareWith);
  }
  if (state.dialog === 'left-out') params.set('show', 'left-out');
  return readableFragment(params);
}

/** A slash needs no escaping in a fragment, and `owner/name` reads better in a shared link. */
export const readableFragment = (params: URLSearchParams) =>
  params.toString().replaceAll('%2F', '/');

const LINKABLE_VIEWS: readonly ViewId[] = [
  'discover',
  'gems',
  'new',
  'community',
  'watchlist',
  'x',
];

/** Read a fragment written by `toFragment`. Anything unknown falls back to the default. */
export function fromFragment(fragment: string, defaultWindow: TimeWindow): RadarState {
  const params = new URLSearchParams(fragment.replace(/^#/, ''));
  const view = LINKABLE_VIEWS.find((id) => id === params.get('view')) ?? 'discover';
  const state = initialState(defaultWindow, view);

  const topic = params.get('topic');
  const window = TIME_WINDOWS.find((value) => String(value) === params.get('window'));
  const sort = params.get('sort') ?? '';
  const sortKey = SORT_KEYS.find((key) => key === sort.replace(/^-/, ''));
  const project = params.get('project');
  const compareWith = params.get('compare');

  return {
    ...state,
    filters: {
      topic: isTopicId(topic) ? topic : '',
      language: (params.get('language') ?? '').slice(0, 40),
      query: (params.get('q') ?? '').slice(0, 70),
      ready: params.get('ready') === '1',
    },
    window: window ?? defaultWindow,
    sort: sortKey ? { key: sortKey, ascending: !sort.startsWith('-') } : state.sort,
    ...(isRepositoryName(project)
      ? {
          project,
          compareWith: isRepositoryName(compareWith) ? compareWith : '',
          dialog: isRepositoryName(compareWith) && compareWith !== project ? 'compare' : 'details',
        }
      : params.get('show') === 'left-out'
        ? { dialog: 'left-out' }
        : {}),
  };
}
