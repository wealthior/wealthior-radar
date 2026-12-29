import { useCallback, useEffect, useMemo, useState } from 'react';
import { CompareProjects } from './components/dialogs/CompareProjects';
import { ConnectX } from './components/dialogs/ConnectX';
import { LeftOut } from './components/dialogs/LeftOut';
import { Methodology } from './components/dialogs/Methodology';
import { ProjectDetails } from './components/dialogs/ProjectDetails';
import { SearchProjects } from './components/dialogs/SearchProjects';
import { ShareProject } from './components/dialogs/ShareProject';
import { Subscribe } from './components/dialogs/Subscribe';
import { EmptyState } from './components/EmptyState';
import { FilterBar } from './components/FilterBar';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { Inspector } from './components/Inspector';
import { Lead } from './components/Lead';
import { Ranking } from './components/Ranking';
import { ResultsTable } from './components/ResultsTable';
import { type Scene, Stage } from './components/radar/Stage';
import { TopicFilter } from './components/radar/TopicFilter';
import { type Saving, SavingContext } from './components/SaveButton';
import { SinceLastVisit } from './components/SinceLastVisit';
import { Icon } from './components/ui/icons';
import { Modal } from './components/ui/Modal';
import { toCsv } from './domain/csv';
import type { Feed } from './domain/feed';
import { findBaseline, HOUR, type MeasuredProject, type TimeWindow } from './domain/metrics';
import { toOpml } from './domain/opml';
import type { Project } from './domain/project';
import { closestInStars, compareBy, matchesFilters, type ViewId } from './domain/ranking';
import { select } from './domain/selection';
import { TOPICS, type TopicId } from './domain/topics';
import { changesSince } from './domain/visit';
import { importedWeek } from './domain/xCounts';
import { I18nProvider, useI18n } from './i18n';
import { download } from './services/download';
import { readSetting, writeSetting } from './services/storage';
import { type DialogId, readableFragment } from './state/radarState';
import { useLastVisit } from './state/useLastVisit';
import { usePreferences } from './state/usePreferences';
import { useRadarState } from './state/useRadarState';
import { useToast } from './state/useToast';
import { useWatchlist } from './state/useWatchlist';
import { useXCounts } from './state/useXCounts';

type Preferences = ReturnType<typeof usePreferences>;

/** Stands in for the watchlist where the view does not show it. */
const NO_PROJECTS: Project[] = [];

/** After this long without a new observation the label says "Snapshot" instead of "Updated". */
const STALE_AFTER = 36 * HOUR;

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
  const watchlist = useWatchlist(feed.projects);
  const [lastVisit, dismissVisit] = useLastVisit(feed.observedAt);
  const [xCounts, setXCounts] = useXCounts();
  const toast = useToast();
  const [search, setSearch] = useState<{ term: string; projects: Project[] }>({
    term: '',
    projects: [],
  });
  const [hovered, setHovered] = useState<MeasuredProject>();
  /** The project the inspector shows. Nothing picked means the leader. */
  const [pickedId, setPickedId] = useState<number>();
  const [scene, setScene] = useState<Scene>(() =>
    readSetting('peaks', false) ? 'peaks' : 'radar',
  );
  const [refreshing, setRefreshing] = useState(false);

  const { view, filters, sort } = state;
  // A link can ask for a window the data does not cover yet.
  const window = isAvailable(state.window) ? state.window : defaultWindow;
  const ranksByChange = view === 'discover' || view === 'gems';

  // Saving a project must not count as a new ranking, or the stage would play its change again.
  const saved = view === 'watchlist' ? watchlist.projects : NO_PROJECTS;
  const { tracked, known, inView, matching, board } = useMemo(
    () =>
      select(
        { tracked: feed.projects, saved, found: search.projects, xCounts },
        view,
        window,
        filters,
      ),
    [feed, saved, search.projects, xCounts, view, window, filters],
  );
  // Kept apart from the ranking, so sorting the table does not touch the stage.
  const rows = useMemo(
    () => [...matching].sort(compareBy(sort.key, sort.ascending)),
    [matching, sort],
  );

  const sinceVisit = useMemo(
    () => lastVisit && changesSince(feed, watchlist.projects, lastVisit),
    [feed, watchlist.projects, lastVisit],
  );

  const leader = board.projects[0];
  const picked = board.projects.find((project) => project.id === pickedId) ?? leader;
  const step = useCallback(
    (by: -1 | 1) => {
      const { projects } = board;
      if (projects.length === 0) return;
      const at = Math.max(
        0,
        projects.findIndex((project) => project.id === pickedId),
      );
      setPickedId(projects[(at + by + projects.length) % projects.length].id);
    },
    [board, pickedId],
  );
  // What each topic would show, with the other filters left as they are.
  const topicCounts = useMemo(() => {
    const narrowed = inView.filter((project) => matchesFilters(project, { ...filters, topic: '' }));
    const perTopic = Object.fromEntries(
      TOPICS.map((topic) => [
        topic.id,
        narrowed.filter((project) => project.topics.includes(topic.id)).length,
      ]),
    ) as Record<TopicId, number>;
    return { perTopic, total: narrowed.length };
  }, [inView, filters]);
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
      setPickedId(undefined);
      globalThis.scrollTo(0, 0);
    },
    [dispatch],
  );
  const open = useCallback(
    (next: DialogId, project?: Project, compareWith?: Project) => {
      dispatch({
        type: 'open',
        dialog: next,
        project: project?.name,
        compareWith: compareWith?.name,
      });
      setHovered(undefined);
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
      // The arrow keys walk through the ranking, unless a field or a dialog has the keyboard.
      const typing =
        event.target instanceof Element && event.target.closest('input, textarea, select');
      if (typing || state.dialog || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'ArrowRight') step(1);
      if (event.key === 'ArrowLeft') step(-1);
    };
    globalThis.addEventListener('keydown', onKeyDown);
    return () => globalThis.removeEventListener('keydown', onKeyDown);
  }, [dispatch, step, state.dialog]);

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
    return `${location.origin}${location.pathname}#${readableFragment(params)}`;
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
  const stale = observedAt < Date.now() / 1000 - STALE_AFTER;
  const selectTopic = (topic: TopicId | '') => {
    dispatch({ type: 'set-filter', filter: { topic } });
    setHovered(undefined);
  };
  const showScene = (next: Scene) => {
    setScene(next);
    writeSetting('peaks', next === 'peaks');
  };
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
    subscribe: m.subscribe.title,
    'left-out': m.leftOut.title,
  };
  const openMethodology = () => open('methodology');
  const openSubscribe = () => open('subscribe');
  const openLeftOut = () => open('left-out');
  const exportReleases = () =>
    download(
      new Blob([toOpml(watchlist.projects)], { type: 'text/x-opml' }),
      'Wealthior-Radar-Releases.opml',
    );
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
      canFilterReady={view !== 'search'}
      onChange={(filter) => dispatch({ type: 'set-filter', filter })}
    />
  );

  return (
    <SavingContext value={saving}>
      <Header
        view={view}
        savedCount={watchlist.projects.length}
        onNavigate={navigate}
        onSearch={() => open('search')}
        onSubscribe={openSubscribe}
        onToggleLocale={preferences.toggleLocale}
      />
      <main className="shell">
        {lastVisit && sinceVisit && (
          <SinceLastVisit
            since={lastVisit}
            changes={sinceVisit}
            onOpen={(project) => open('details', project)}
            onDismiss={dismissVisit}
          />
        )}
        {!leader || !picked ? (
          <>
            <Lead title={title} hint={m.views[view].hint} summary={summary} metric={board.metric} />
            {filters.topic && (
              <div className="stage empty">
                <TopicFilter
                  topic={filters.topic}
                  counts={topicCounts.perTopic}
                  total={topicCounts.total}
                  onSelect={selectTopic}
                />
              </div>
            )}
            {filterBar}
            <EmptyState
              emptyWatchlist={view === 'watchlist' && watchlist.projects.length === 0}
              onReset={() => navigate('discover')}
            />
          </>
        ) : (
          <>
            <Lead
              title={title}
              hint={m.views[view].hint}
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
              scene={{ selected: scene, onSelect: showScene }}
              onShare={picked.baseline ? () => open('share', picked) : undefined}
            />
            <Stage
              board={board}
              topic={filters.topic}
              scene={scene}
              picked={picked}
              hovered={hovered}
              onPick={(project) => setPickedId(project.id)}
              onHover={setHovered}
              onSelectTopic={selectTopic}
            >
              <TopicFilter
                topic={filters.topic}
                counts={topicCounts.perTopic}
                total={topicCounts.total}
                onSelect={selectTopic}
              />
            </Stage>
            <div className="stageFoot">
              <p>
                {scene === 'radar'
                  ? m.stage.readRadar(m.metrics[board.metric])
                  : m.stage.readPeaks(m.metrics[board.metric])}{' '}
                <span>{scene === 'radar' ? m.stage.pickRadar : m.stage.pickPeaks}</span>
              </p>
              <button type="button" onClick={openMethodology}>
                <Icon name="clock" size={16} />
                {stale ? m.intro.snapshot : m.intro.updated} {format.dateTime(observedAt)}
              </button>
            </div>
            <Inspector
              project={picked}
              board={board}
              onStep={step}
              onOpenDetails={() => open('details', picked)}
            />
            <Ranking
              title={m.views[view].leaders}
              board={board}
              picked={picked}
              onPick={(project) => setPickedId(project.id)}
            />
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
              onExportReleases={view === 'watchlist' ? exportReleases : undefined}
              x={{
                imported: hasXCounts,
                onOpen: () => (hasXCounts ? navigate('x') : open('x', leader)),
                onManage: view === 'x' ? () => open('x', leader) : undefined,
              }}
              onOpenMethodology={openMethodology}
            />
          </>
        )}
        <Footer
          onOpenMethodology={openMethodology}
          onSubscribe={openSubscribe}
          onOpenLeftOut={openLeftOut}
        />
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
          {dialog === 'subscribe' && (
            <Subscribe savedCount={watchlist.projects.length} onExport={exportReleases} />
          )}
          {dialog === 'methodology' && (
            <Methodology
              feed={feed}
              comparable={tracked.filter((project) => project.baseline).length}
              onOpenLeftOut={openLeftOut}
            />
          )}
          {dialog === 'left-out' && <LeftOut excluded={feed.excluded} />}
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
