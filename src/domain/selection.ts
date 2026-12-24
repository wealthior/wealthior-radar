import { type MeasuredProject, measure, type TimeWindow, type XCounts } from './metrics';
import type { Project } from './project';
import {
  type Board,
  belongsToView,
  type Filters,
  matchesFilters,
  rank,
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

/**
 * The first topic of a project gives it its colour and its label. With one
 * topic chosen, that is the topic for all of them.
 */
function underTopic(project: MeasuredProject, topic: Filters['topic']): MeasuredProject {
  if (!topic || project.topics[0] === topic) return project;
  return { ...project, topics: [topic, ...project.topics.filter((other) => other !== topic)] };
}

export interface Selection {
  /** Every tracked project, measured over the selected window. */
  tracked: MeasuredProject[];
  /** Everything a dialog may refer to: the projects of the view first, then the tracked ones. */
  known: MeasuredProject[];
  /** The projects of the view before filters. */
  inView: MeasuredProject[];
  /** After filters, in no particular order. */
  matching: MeasuredProject[];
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
  const matching = inView
    .filter((project) => matchesFilters(project, filters))
    .map((project) => underTopic(project, filters.topic));

  return {
    tracked,
    known,
    inView,
    matching,
    board: rank(matching, VIEW_METRIC[view]),
  };
}
