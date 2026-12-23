import { useCallback, useEffect, useMemo, useState } from 'react';
import { CompareProjects } from './components/dialogs/CompareProjects';
import { ConnectX } from './components/dialogs/ConnectX';
import { Methodology } from './components/dialogs/Methodology';
import { ProjectDetails } from './components/dialogs/ProjectDetails';
import { SearchProjects } from './components/dialogs/SearchProjects';
import { ShareProject } from './components/dialogs/ShareProject';
import { EmptyState } from './components/EmptyState';
import { FilterBar } from './components/FilterBar';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { Lead } from './components/Lead';
import { Leaderboard } from './components/Leaderboard';
import { ResultsTable } from './components/ResultsTable';
import { RadarPanel } from './components/radar/RadarPanel';
import { type Saving, SavingContext } from './components/SaveButton';
import { Modal } from './components/ui/Modal';
import { Period } from './components/ui/Period';
import { toCsv } from './domain/csv';
import type { Feed } from './domain/feed';
import { findBaseline, type MeasuredProject, type TimeWindow } from './domain/metrics';
import type { Project } from './domain/project';
import { closestInStars, type ViewId } from './domain/ranking';
import { select } from './domain/selection';
import { importedWeek } from './domain/xCounts';
import { I18nProvider, useI18n } from './i18n';
import { download } from './services/download';
import type { DialogId } from './state/radarState';
import { usePreferences } from './state/usePreferences';
import { useRadarState } from './state/useRadarState';
import { useToast } from './state/useToast';
import { useWatchlist } from './state/useWatchlist';
import { useXCounts } from './state/useXCounts';

type Preferences = ReturnType<typeof usePreferences>;

export function App({ feed }: { feed: Feed }) {
  const preferences = usePreferences();
  return (
    <I18nProvider locale={preferences.locale}>
      <Radar feed={feed} preferences={preferences} />
    </I18nProvider>
  );
}

function Radar({ feed, preferences }: { feed: Feed; preferences: Preferences }) {
  const { m, format } = useI18n();

  // A window can be offered once at least one project has an observation that far back.
  const isAvailable = useCallback(
    (window: TimeWindow) =>
      feed.projects.some((project) => findBaseline(project.history, window) !== null),
    [feed],
  );
  const defaultWindow: TimeWindow = isAvailable(1) ? 1 : 'all';

  const [state, dispatch] = useRadarState(defaultWindow);
  const watchlist = useWatchlist();
  const [xCounts, setXCounts] = useXCounts();
  const toast = useToast();
  const [search, setSearch] = useState<{ term: string; projects: Project[] }>({
    term: '',
    projects: [],
  });
  const [hovered, setHovered] = useState<MeasuredProject>();
  const [expanded, setExpanded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const { view, filters, sort } = state;
  // A link can ask for a window the data does not cover yet.
  const window = isAvailable(state.window) ? state.window : defaultWindow;
  const ranksByChange = view === 'discover' || view === 'gems';

  const { tracked, known, inView, rows, board } = useMemo(
    () =>
      select(
        { tracked: feed.projects, saved: watchlist.projects, found: search.projects, xCounts },
        view,
        window,
        filters,
        sort,
      ),
    [feed, watchlist.projects, search.projects, xCounts, view, window, filters, sort],
  );

  const leader = board.projects[0];
  const focus = board.projects.find((project) => project.id === hovered?.id) ?? leader;
  const requested = known.find((project) => project.name === state.project);
  const selected = requested ?? known[0];
  const other =
    known.find((project) => project.name === state.compareWith && project.id !== selected?.id) ??
    (selected && closestInStars(selected, known));
  // A link to a project that has left the sample opens the plain view.
  const needsProject = state.dialog === 'details' || state.dialog === 'compare';
  const dialog: DialogId | null = needsProject && !requested ? null : state.dialog;

  const hasXCounts = tracked.some((project) => project.xPosts !== null);

  const navigate = useCallback(
    (next: ViewId, query?: string) => {
      dispatch({ type: 'show-view', view: next, query });
      setHovered(undefined);
      setExpanded(false);
      globalThis.scrollTo(0, 0);
    },
    [dispatch],
  );
  const open = useCallback(
    (next: DialogId, project?: MeasuredProject, compareWith?: MeasuredProject) => {
      dispatch({
        type: 'open',
        dialog: next,
        project: project?.name,
        compareWith: compareWith?.name,
      });
      setHovered(undefined);
      setExpanded(false);
    },
    [dispatch],
  );
  const close = useCallback(() => dispatch({ type: 'close' }), [dispatch]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        dispatch({ type: 'open', dialog: 'search' });
      }
      if (event.key === 'Escape') setExpanded(false);
    };
    globalThis.addEventListener('keydown', onKeyDown);
    return () => globalThis.removeEventListener('keydown', onKeyDown);
  }, [dispatch]);

  const { isSaved, toggle: toggleSaved, ready: watchlistReady } = watchlist;
  const { notify } = toast;
  const saving = useMemo<Saving>(
    () => ({
      isSaved,
      enabled: watchlistReady && !refreshing,
      toggle: async (project) => {
        const removing = isSaved(project);
        const result = await toggleSaved(project);
        if (removing && view === 'watchlist') close();
        notify(
          result === 'session-only'
            ? m.bookmark.sessionOnly
            : removing
              ? m.bookmark.removed
              : m.bookmark.saved,
        );
      },
    }),
    [isSaved, toggleSaved, watchlistReady, refreshing, view, close, notify, m],
  );

  async function refreshSelected() {
    if (!selected || refreshing) return;
    setRefreshing(true);
    try {
      await watchlist.refresh(selected);
      notify(m.details.updated);
    } catch {
      notify(m.details.updateFailed);
    } finally {
      setRefreshing(false);
    }
  }

  function changeXCounts(next: typeof xCounts) {
    if (!setXCounts(next)) notify(m.x.sessionOnly);
    if (feed.projects.some((project) => next[project.name])) navigate('x');
    else if (view === 'x') navigate('discover');
    else {
      close();
      notify(m.x.updated);
    }
  }

  /** A link that reopens the dialog. Only tracked projects have a stable address. */
  function linkTo(project: MeasuredProject, compareWith?: MeasuredProject) {
    const isTracked = (item: MeasuredProject) => tracked.some((p) => p.id === item.id);
    if (view === 'watchlist' || view === 'search') return undefined;
    if (!isTracked(project) || (compareWith && !isTracked(compareWith))) return undefined;
    const params = new URLSearchParams({ project: project.name });
    if (compareWith) params.set('compare', compareWith.name);
    return `${location.origin}${location.pathname}#${params}`;
  }

  const title = view === 'search' && search.term ? search.term : m.views[view].title;
  const observedAt =
    view === 'community'
      ? (feed.storiesAt ?? feed.observedAt)
      : view === 'search'
        ? (inView[0]?.observedAt ?? feed.observedAt)
        : feed.observedAt;
  const summary =
    view === 'discover'
      ? m.intro.measured(board.measured, rows.length - board.measured)
      : m.intro.projects(inView.length);
  const baselines = board.projects.flatMap((project) => project.baseline?.[0] ?? []);
  const period =
    ranksByChange && baselines.length > 0 ? (
      <Period from={format.date(Math.min(...baselines))} to={format.date(feed.observedAt)} />
    ) : (
      m.metrics[board.metric]
    );
  const languages = [...new Set(inView.map((project) => project.language).filter(Boolean))].sort();
  const firstObservation = Math.min(...feed.projects.map((project) => project.history[0][0]));

  const dialogTitles: Record<DialogId, string> = {
    details: selected?.name ?? '',
    compare: m.compare.title,
    share: m.share.title,
    'share-comparison': m.share.titlePair,
    x: m.x.title,
    search: m.search.title,
    methodology: m.methodology.title,
  };
  const openMethodology = () => open('methodology');
  // Sharing and comparing are reached from a project and lead back to it.
  const backTarget: DialogId | undefined = !requested
    ? undefined
    : dialog === 'share-comparison'
      ? 'compare'
      : dialog === 'compare' || dialog === 'share' || dialog === 'x'
        ? 'details'
        : undefined;

  const filterBar = (
    <FilterBar
      filters={filters}
      languages={languages}
      xWeek={view === 'x' ? importedWeek(xCounts) : undefined}
      onChange={(filter) => dispatch({ type: 'set-filter', filter })}
    />
  );

  return (
    <SavingContext value={saving}>
      <Header
        view={view}
        savedCount={watchlist.projects.length}
        theme={preferences.theme}
        onNavigate={navigate}
        onSearch={() => open('search')}
        onToggleLocale={preferences.toggleLocale}
        onToggleTheme={preferences.toggleTheme}
      />
      <main className="shell">
        {!leader || !focus ? (
          <>
            <Lead
              title={title}
              hint={m.views[view].hint}
              observedAt={observedAt}
              summary={summary}
              metric={board.metric}
              onOpenLeader={() => {}}
              onShare={() => {}}
              onOpenMethodology={openMethodology}
            />
            {filterBar}
            <EmptyState
              emptyWatchlist={view === 'watchlist' && watchlist.projects.length === 0}
              onReset={() => navigate('discover')}
            />
          </>
        ) : (
          <>
            <div className="hero">
              <Lead
                title={title}
                hint={m.views[view].hint}
                observedAt={observedAt}
                summary={summary}
                leader={leader}
                metric={board.metric}
                period={ranksByChange ? window : view === 'new' ? 'all' : undefined}
                window={
                  ranksByChange
                    ? {
                        selected: window,
                        isAvailable,
                        onSelect: (next) => {
                          dispatch({ type: 'set-window', window: next });
                          setHovered(undefined);
                        },
                      }
                    : undefined
                }
                onOpenLeader={() => open('details', leader)}
                onShare={() => open('share', leader)}
                onOpenMethodology={openMethodology}
              />
              <Leaderboard
                title={m.views[view].leaders}
                caption={period}
                board={board}
                focus={focus}
                onSelect={(project) => open('details', project)}
                onHover={setHovered}
                onCompareTopTwo={() => open('compare', leader, board.projects[1])}
              />
              <RadarPanel
                board={board}
                topic={filters.topic}
                focus={focus}
                hovering={hovered !== undefined}
                expanded={expanded}
                onToggleExpanded={() => setExpanded((value) => !value)}
                onSelect={(project) => open('details', project)}
                onHover={setHovered}
                onSelectTopic={(topic) => {
                  dispatch({ type: 'set-filter', filter: { topic } });
                  setHovered(undefined);
                }}
                onOpenMethodology={openMethodology}
              />
            </div>
            {view === 'discover' && !isAvailable(1) && (
              <div className="sampleNote">
                {m.intro.firstMeasurements(format.date(firstObservation))}
              </div>
            )}
            {filterBar}
            <ResultsTable
              projects={rows}
              sort={sort}
              page={state.page}
              onSort={(key) => dispatch({ type: 'sort-by', key })}
              onPage={(page) => dispatch({ type: 'go-to-page', page })}
              onSelect={(project) => open('details', project)}
              onCompare={(project) => open('compare', project)}
              onAddXCounts={(project) => open('x', project)}
              onExport={() =>
                download(
                  new Blob([toCsv(rows, xCounts)], { type: 'text/csv' }),
                  'Wealthior-Radar.csv',
                )
              }
              x={{
                imported: hasXCounts,
                onOpen: () => (hasXCounts ? navigate('x') : open('x', leader)),
                onManage: view === 'x' ? () => open('x', leader) : undefined,
              }}
              onOpenMethodology={openMethodology}
            />
          </>
        )}
        <Footer onOpenMethodology={openMethodology} />
      </main>

      {dialog && (
        <Modal
          // One panel stays open while its content changes; only search is a separate dialog.
          key={dialog === 'search' ? 'palette' : 'panel'}
          variant={dialog === 'search' ? 'palette' : 'panel'}
          title={dialogTitles[dialog]}
          onClose={close}
          onBack={backTarget ? () => open(backTarget) : undefined}
        >
          {dialog === 'search' && (
            <SearchProjects
              projects={tracked}
              onFilter={(query) => navigate('discover', query.trim())}
              onSelect={(project) => open('details', project)}
              onGitHubResults={(projects, term) => {
                setSearch({ term, projects });
                navigate('search');
              }}
            />
          )}
          {dialog === 'methodology' && (
            <Methodology
              feed={feed}
              comparable={tracked.filter((project) => project.baseline).length}
            />
          )}
          {selected && dialog === 'details' && (
            <ProjectDetails
              project={selected}
              xCounts={xCounts}
              status={toast.message}
              refresh={
                view === 'watchlist' ? { busy: refreshing, run: refreshSelected } : undefined
              }
              onCompare={() => open('compare')}
              onShare={() => open('share')}
              onImportXCounts={() => open('x', selected)}
            />
          )}
          {selected && other && dialog === 'compare' && (
            <CompareProjects
              project={selected}
              other={other}
              candidates={known}
              onChangeOther={(project) => dispatch({ type: 'compare-with', project: project.name })}
              onOpenOther={() => open('details', other)}
              onShare={() => open('share-comparison')}
            />
          )}
          {selected && dialog === 'share' && (
            <ShareProject project={selected} link={linkTo(selected)} />
          )}
          {selected && other && dialog === 'share-comparison' && (
            <ShareProject project={selected} other={other} link={linkTo(selected, other)} />
          )}
          {selected && dialog === 'x' && (
            <ConnectX
              project={selected}
              projects={[...board.projects, ...known.filter((p) => !board.projects.includes(p))]}
              counts={xCounts}
              onChange={changeXCounts}
            />
          )}
        </Modal>
      )}
      {!dialog && toast.message && (
        <div className="toast" role="status">
          {toast.message}
        </div>
      )}
    </SavingContext>
  );
}
