import { type MeasuredProject, measure, type TimeWindow, type XCounts } from './metrics';
import type { Project } from './project';
import {
  type Board,
  belongsToView,
  compareBy,
  type Filters,
  matchesFilters,
  rank,
  type SortKey,
  VIEW_METRIC,
  type ViewId,
} from './ranking';

export interface Sources {
  /** The projects of the feed. */
  tracked: readonly Project[];
  /** The visitor's watchlist. */
  saved: readonly Project[];
  /** Results of the last GitHub search. */
  found: readonly Project[];
  xCounts: XCounts;
}

export interface Selection {
  /** Every tracked project, measured over the selected window. */
  tracked: MeasuredProject[];
  /** Everything a dialog may refer to: the projects of the view first, then the tracked ones. */
  known: MeasuredProject[];
  /** The projects of the view before filters. */
  inView: MeasuredProject[];
  /** After filters, in table order. */
  rows: MeasuredProject[];
  /** After filters, ranked by the metric of the view. */
  board: Board;
}

/**
 * Derive what a view shows from the raw sources. The watchlist, search
 * results and new arrivals are always measured against their first
 * observation: for a saved project that is the moment it was saved, and for
 * an arrival the moment it entered the sample.
 */
export function select(
  sources: Sources,
  view: ViewId,
  window: TimeWindow,
  filters: Filters,
  sort: { key: SortKey; ascending: boolean },
): Selection {
  const tracked = sources.tracked.map((project) => measure(project, window, sources.xCounts));
  const sinceFirst = (project: Project) => measure(project, 'all', sources.xCounts);
  const base =
    view === 'watchlist'
      ? sources.saved.map(sinceFirst)
      : view === 'search'
        ? sources.found.map(sinceFirst)
        : view === 'new'
          ? sources.tracked.map(sinceFirst)
          : tracked;

  const ids = new Set(base.map((project) => project.id));
  const known = base === tracked ? tracked : [...base, ...tracked.filter((p) => !ids.has(p.id))];
  const inView = base.filter((project) => belongsToView(project, view));
  const filtered = inView.filter((project) => matchesFilters(project, filters));

  return {
    tracked,
    known,
    inView,
    rows: [...filtered].sort(compareBy(sort.key, sort.ascending)),
    board: rank(filtered, VIEW_METRIC[view]),
  };
}
