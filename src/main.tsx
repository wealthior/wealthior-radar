import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Search,
  Star,
  GitFork,
  Bookmark,
  Sun,
  Moon,
  ExternalLink,
  ArrowUpRight,
  ArrowRight,
  ArrowDown,
  ArrowUp,
  History as Clock,
  Share2,
  ChevronLeft,
  ChevronRight,
  Download,
  Radio,
  Orbit,
  TrendingUp,
  Gem,
  Info,
  Layers3,
  Globe,
  RefreshCw,
  ChartNoAxesCombined,
  Scale,
  X,
  SlidersHorizontal,
  Check,
  Clock3,
  Activity,
  MoveUpRight,
  Scan,
  ZoomIn,
  Expand,
  Shrink,
} from 'lucide-react';
import { Avatar, Radar, History } from './visuals';
import { Modal, SearchPanel, Share, Social, Compare, XImport, XLogo, Copy } from './dialogs';
import {
  Feed,
  Range,
  Project,
  Row,
  XMap,
  num,
  signed,
  date,
  stamp,
  day,
  iso,
  topics,
  names,
  repo,
  colors,
  github,
  xsearch,
  read,
  save,
  localDB,
  measure,
  fromGH,
  checkedFeed,
  asCSV,
  download,
  baseline,
} from './data';
import './style.css';
type View = 'explore' | 'gems' | 'community' | 'watch' | 'custom' | 'x';
type Dialog = '' | 'methods' | 'search' | 'details' | 'share' | 'compare' | 'pair' | 'x';
type Metric = 'stars' | 'delta' | 'points' | 'posts' | 'percent';
type Order = Metric | 'forks' | 'name';
const menu: [View, typeof Star, string, string][] = [
  ['explore', Radio, 'Discover', 'Entdecken'],
  ['gems', Gem, 'Hidden gems', 'Geheimtipps'],
  ['community', Globe, 'Community', 'Community'],
  ['watch', Bookmark, 'Watchlist', 'Merkliste'],
];
const windows: Range[] = [1, 7, 30, 0];
const initHash = new URLSearchParams(location.hash.slice(1));
const has = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const rank =
  (key: Order, asc = false) =>
  (a: Row, b: Row) => {
    const x = a[key],
      y = b[key];
    return x === null || y === null
      ? Number(x === null) - Number(y === null)
      : (typeof x === 'string' ? x.localeCompare(String(y)) : x - Number(y)) * (asc ? 1 : -1) ||
          a.name.localeCompare(b.name);
  };
const format = (n: number | null, d: boolean) =>
  has(n)
    ? n.toLocaleString(d ? 'de-CH' : 'en-US', {
        maximumFractionDigits: 1,
        minimumFractionDigits: 1,
        signDisplay: 'exceptZero',
      }) + '%'
    : '·';
const initials = () => {
  try {
    return JSON.parse(localStorage.getItem('wr1:watch') || '[]');
  } catch {
    return [];
  }
};
function App({ feed }: { feed: Feed }) {
  const [de, language] = useState(read('de', false)),
    [light, theme] = useState(read('light', false));
  const t = (en: string, german: string) => (de ? german : en);
  const [watch, setWatch] = useState<Project[]>([]),
    [ready, loaded] = useState(false);
  const [v, view] = useState<View>('explore'),
    [topic, tag] = useState(''),
    [lang, chooseLang] = useState(''),
    [query, filter] = useState('');
  const [custom, remote] = useState<Project[]>([]),
    [keyword, term] = useState('');
  const [xdata, putX] = useState<XMap>(read('xcounts', {}));
  const usable = (window: Range) => feed.rows.some((p) => baseline(p.history, window));
  const [period, win] = useState<Range>(usable(1) ? 1 : 0);
  const [order, sort] = useState<Order>('delta'),
    [asc, flip] = useState(false),
    [page, pageTo] = useState(0);
  const [hover, hovered] = useState<Row>(),
    [chosen, pick] = useState(initHash.get('project') || ''),
    [other, second] = useState(initHash.get('compare') || '');
  const [modal, dialog] = useState<Dialog>(''),
    [full, zoom] = useState(false);
  const [message, toast] = useState(''),
    [checking, check] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const notify = (s: string) => {
    clearTimeout(timer.current);
    toast(s);
    timer.current = setTimeout(() => toast(''), 3600);
  };
  const isWatch = v === 'watch',
    isCustom = v === 'custom',
    isSocial = v === 'community',
    isX = v === 'x',
    gems = v === 'gems';
  const metric: Metric = gems
    ? 'percent'
    : isCustom
      ? 'stars'
      : isSocial
        ? 'points'
        : isX
          ? 'posts'
          : 'delta';
  const all = useMemo(() => feed.rows.map((p) => measure(p, period, xdata)), [feed, period, xdata]);
  const working = useMemo(
    () =>
      isWatch
        ? watch.map((p) => measure(p, 0, xdata))
        : isCustom
          ? custom.map((p) => measure(p, 0, xdata))
          : all,
    [watch, all, custom, isWatch, isCustom, xdata],
  );
  const list = [...working, ...all.filter((p) => !working.some((w) => w.uid === p.uid))];
  const selected = list.find((p) => p.name === chosen) || list[0];
  const baseRows = working.filter((p) =>
    gems
      ? p.stars < 1000 && p.stars >= 20 && has(p.percent) && p.percent > 0
      : isSocial
        ? p.hn.length > 0
        : isX
          ? has(p.posts)
          : true,
  );
  const rows = baseRows.filter(
    (p) =>
      (!topic || p.tags.includes(topic)) &&
      (!lang || p.language === lang) &&
      [p.name, p.language, p.description, ...p.tags]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const ranked = rows.filter((p) => has(p[metric])).sort(rank(metric));
  const board = ranked.length ? ranked : [...rows].sort(rank('stars'));
  const effective = ranked.length ? metric : 'stars';
  const ordered = rows.slice().sort(rank(order, asc)),
    current = Math.min(page, Math.max(0, Math.ceil(rows.length / 10) - 1));
  const lead = board[0],
    hovering = (hover && board.find((p) => p.uid === hover.uid)) || lead;
  const alternate =
    list.find((p) => p.name === other && p.uid !== selected.uid) ||
    list
      .filter((p) => p.uid !== selected.uid)
      .sort((a, b) => Math.abs(a.stars - selected.stars) - Math.abs(b.stars - selected.stars))[0];
  const scoreName = (k: Metric) =>
    ({
      delta: t('Net stars', 'Stars netto'),
      percent: t('Growth', 'Wachstum'),
      points: 'HN points',
      posts: t('X posts', 'X-Posts'),
      stars: 'Stars',
    })[k];
  const showVal = (p: Row, k: Metric = effective) =>
    !has(p[k])
      ? t('New', 'Neu')
      : k === 'percent'
        ? format(p.percent, de)
        : k === 'delta'
          ? signed(p.delta!, de)
          : num(p[k]!, de);
  const labels = {
    explore: t('Trending repositories', 'Projekte im Trend'),
    gems: t('Hidden gems', 'Geheimtipps'),
    watch: t('Your watchlist', 'Deine Merkliste'),
    community: 'Hacker News',
    custom: keyword,
    x: t('Signals from X', 'Signale von X'),
  };
  const start = ranked.map((r) => r.base?.[0]).filter(has);
  const interval = start.length ? date(Math.min(...start), de) + ' → ' + date(feed.stamp, de) : '';
  const changes = v === 'explore' || gems;
  const subtitle = {
    explore: t(
      'Ranked by net stars gained between GitHub snapshots.',
      'Nach Nettozuwachs zwischen GitHub-Messungen sortiert.',
    ),
    gems: t(
      'Growing projects with 20 to 999 stars, ranked by percentage gain.',
      'Wachsende Projekte mit 20 bis 999 Stars, nach prozentualem Zuwachs.',
    ),
    watch: t(
      'Check GitHub for changes since you saved each project. Stored on this device.',
      'Veränderungen seit dem Speichern prüfen. Nur auf diesem Gerät gespeichert.',
    ),
    community: t(
      'Tracked repositories linked in recent Hacker News stories.',
      'Verfolgte Projekte mit Links in aktuellen Hacker-News-Beiträgen.',
    ),
    custom: t(
      'GitHub search results by total stars. Save projects to track future changes.',
      'GitHub-Treffer nach Stars. Speichere Projekte für spätere Vergleiche.',
    ),
    x: t(
      'Seven days of link counts, imported on this device.',
      'Sieben Tage mit Projektlinks, auf diesem Gerät importiert.',
    ),
  }[v];
  const reset = () => {
    tag('');
    filter('');
    chooseLang('');
    hovered(undefined);
    flip(false);
    pageTo(0);
  };
  function to(next: View) {
    view(next);
    reset();
    pick('');
    second('');
    sort(
      (
        {
          explore: 'delta',
          gems: 'percent',
          community: 'points',
          x: 'posts',
          watch: 'delta',
          custom: 'stars',
        } as const
      )[next],
    );
    dialog('');
    zoom(false);
    history.replaceState(null, '', location.pathname);
    window.scrollTo(0, 0);
  }
  function detail(p: Row, kind: Dialog = 'details') {
    pick(p.name);
    second('');
    dialog(kind);
    zoom(false);
    hovered(undefined);
  }
  function close() {
    dialog('');
    if (location.hash) history.replaceState(null, '', location.pathname);
  }
  function linkFor(p: Row, b?: Row) {
    if (
      !all.some((a) => a.uid === p.uid) ||
      (b && !all.some((a) => a.uid === b.uid)) ||
      isWatch ||
      isCustom
    )
      return;
    const params = new URLSearchParams({ project: p.name, ...(b ? { compare: b.name } : {}) });
    return location.origin + location.pathname + '#' + params;
  }
  useEffect(() => {
    document.documentElement.lang = de ? 'de' : 'en';
    save('de', de);
  }, [de]);
  useEffect(() => {
    document.documentElement.dataset.theme = light ? 'light' : 'dark';
    save('light', light);
  }, [light]);
  useEffect(() => {
    const open = () => {
      const params = new URLSearchParams(location.hash.slice(1)),
        id = params.get('project'),
        id2 = params.get('compare');
      if (all.some((p) => p.name === id)) {
        pick(id!);
        second(id2 || '');
        dialog(id2 && all.some((p) => p.name === id2 && p.name !== id) ? 'compare' : 'details');
      }
    };
    open();
    window.addEventListener('hashchange', open);
    const keys = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        dialog('search');
      }
      if (e.key === 'Escape') zoom(false);
    };
    window.addEventListener('keydown', keys);
    const restore = (items: Project[]) => {
      if (!items.length && !read('migrated', false)) {
        const ids = initials();
        items = feed.rows
          .filter((p) => Array.isArray(ids) && ids.includes(p.name))
          .map((p) => ({ ...p, history: [p.history.at(-1)!] }));
        save('migrated', true);
        if (items.length) localDB('set', items).catch(() => save('list', items));
      }
      setWatch(items);
      loaded(true);
    };
    localDB('get')
      .then(restore)
      .catch(() => restore(read('list', [])));
    return () => {
      window.removeEventListener('keydown', keys);
      window.removeEventListener('hashchange', open);
    };
  }, []);
  async function persist(next: Project[]) {
    setWatch(next);
    try {
      await localDB('set', next);
    } catch {
      if (!save('list', next))
        notify(
          t('Session only. Browser storage unavailable.', 'Speicher blockiert. Nur für diese Sitzung.'),
        );
    }
  }
  function marked(p: Project) {
    return watch.some((q) => q.uid === p.uid);
  }
  function toggle(p: Row) {
    if (!ready) return;
    const had = marked(p),
      { uid, name, language, description, tags, created, avatar, license, release, hn, pushed } = p;
    persist(
      had
        ? watch.filter((r) => r.uid !== uid)
        : [
            ...watch,
            {
              uid,
              name,
              language,
              description,
              tags,
              created,
              avatar,
              license,
              release,
              hn,
              pushed,
              history: [p.history.at(-1)!],
            },
          ],
    );
    if (had && isWatch) close();
    notify(
      had
        ? t('Removed from watchlist', 'Aus Merkliste entfernt')
        : t('Saved on this device', 'Auf diesem Gerät gespeichert'),
    );
  }
  async function refresh(p: Row) {
    if (checking) return;
    check(true);
    try {
      const r = await fetch('https://api.github.com/repos/' + p.name, {
        signal: AbortSignal.timeout(13000),
        credentials: 'omit',
        redirect: 'error',
        cache: 'no-cache',
      });
      if (!r.ok) throw Error();
      const [item] = fromGH([await r.json()], Math.floor(Date.now() / 1000));
      if (
        item?.uid !== p.uid ||
        item.name.toLowerCase() !== p.name.toLowerCase() ||
        item.history[0][0] <= p.now
      )
        throw Error();
      await persist(
        watch.map((project) =>
          project.uid === p.uid
            ? {
                ...project,
                pushed: item.pushed,
                history: [project.history[0], ...project.history.slice(1).slice(-119), item.history[0]],
              }
            : project,
        ),
      );
      notify(t('Counters updated', 'Zähler aktualisiert'));
    } catch {
      notify(
        t(
          'GitHub unavailable or identity changed. Try later.',
          'GitHub nicht verfügbar oder Projekt geändert. Später erneut versuchen.',
        ),
      );
    } finally {
      check(false);
    }
  }
  const pin = (p: Row) => (
    <button
      disabled={!ready || checking}
      className={'icon save ' + (marked(p) ? 'marked' : '')}
      title={
        marked(p) ? t('Remove bookmark', 'Lesezeichen entfernen') : t('Save project', 'Projekt merken')
      }
      aria-label={(marked(p) ? t('Remove ', 'Entfernen ') : t('Save ', 'Merken ')) + p.name}
      onClick={(e) => {
        e.stopPropagation();
        toggle(p);
      }}
    >
      <Bookmark fill={marked(p) ? 'currentColor' : 'none'} />
    </button>
  );
  const openX = (p?: Row) => detail(p || lead || all[0], 'x');
  const xNav = () => (Object.keys(xdata).some((k) => all.some((r) => r.name === k)) ? to('x') : openX());
  const panes = {
    details: selected.name,
    share: t('Share project', 'Projekt teilen'),
    pair: t('Share comparison', 'Vergleich teilen'),
    x: t('Connect X privately', 'X privat verbinden'),
    compare: t('Compare projects', 'Projekte vergleichen'),
    methods: t('Sources & methodology', 'Quellen und Methode'),
    search: t('Search projects', 'Projekte suchen'),
  };
  const max = Math.max(...board.map((p) => Math.abs(p[effective] ?? 0)), 1);
  const leadDetail = lead && lead.delta != null ? lead.delta : 0;
  const compareLeader = () => {
    if (lead && board[1]) {
      pick(lead.name);
      second(board[1].name);
      dialog('compare');
    }
  };
  const openQuery = (q: string) => {
    to('explore');
    filter(q.trim());
  };
  const sourceLabel =
    feed.stamp * 1000 < Date.now() - 36 * 3600000
      ? t('Snapshot', 'Datenstand')
      : t('Updated', 'Aktualisiert');
  return (
    <>
      <header>
        <div className="shell bar">
          <button className="brand" onClick={() => to('explore')}>
            <svg width="36" height="29" viewBox="0 0 44 32" fill="currentColor">
              <path d="M1 3h8l6 16 6-16h8L19 29h-8zm22 18 4-10 3 8 6-16h8L34 29h-8z" />
            </svg>
            <span>
              Wealthior <b>Radar</b>
            </span>
          </button>
          <nav>
            {menu.map(([key, Icon, a, b]) => (
              <button
                key={key}
                aria-current={key === v ? 'page' : undefined}
                title={t(a, b)}
                onClick={() => to(key)}
              >
                <Icon />
                <span>{t(a, b)}</span>
                {key === 'watch' && watch.length > 0 && <em>{watch.length}</em>}
              </button>
            ))}
          </nav>
          <div className="tools">
            <button
              className="searchBtn"
              aria-label={t('Search projects', 'Projekte suchen')}
              onClick={() => dialog('search')}
            >
              <Search />
              <span>{t('Search', 'Suchen')}</span>
              <kbd>⌘ K</kbd>
            </button>
            <button className="icon" title={de ? 'English' : 'Deutsch'} onClick={() => language(!de)}>
              {de ? 'EN' : 'DE'}
            </button>
            <button
              className="icon"
              aria-label={t('Switch theme', 'Design wechseln')}
              onClick={() => theme(!light)}
            >
              {light ? <Moon /> : <Sun />}
            </button>
          </div>
        </div>
      </header>
      <main className="shell">
        <section className="intro">
          <div>
            <h1>{labels[v]}</h1>
            <div className="dateLine">
              <button onClick={() => dialog('methods')}>
                <Clock3 />
                {sourceLabel}{' '}
                {stamp(
                  isSocial
                    ? feed.hnAt || feed.stamp
                    : isCustom
                      ? working[0]?.now || feed.stamp
                      : feed.stamp,
                  de,
                )}
              </button>
              <span className="dotSep">·</span>
              <span>
                {v === 'explore'
                  ? ranked.length +
                    t(' measured', ' gemessen') +
                    ' · ' +
                    (rows.length - ranked.length) +
                    t(' pending', ' offen')
                  : baseRows.length + t(' projects', ' Projekte')}
              </span>
            </div>
          </div>
          <div className="actions">
            {changes && (
              <div className="segment">
                {windows.map((k) => (
                  <button
                    key={k}
                    disabled={!usable(k)}
                    className={k === period ? 'chosen' : ''}
                    title={
                      !usable(k)
                        ? t('Waiting for a matching observation', 'Passende Messung fehlt noch')
                        : undefined
                    }
                    onClick={() => {
                      win(k);
                      pageTo(0);
                      hovered(undefined);
                    }}
                  >
                    {k ? (k === 1 ? '24h' : k + (de ? 'T' : 'd')) : t('Since start', 'Seit Start')}
                  </button>
                ))}
              </div>
            )}
            <button className="secondary" onClick={xNav}>
              <XLogo />
              {Object.keys(xdata).some((k) => all.some((r) => r.name === k))
                ? t('X signals', 'X-Signale')
                : t('Connect X', 'X verbinden')}
            </button>
            {isX && (
              <button className="secondary" onClick={() => openX()}>
                {t('Manage', 'Verwalten')}
              </button>
            )}
            <button
              className="primary"
              aria-label={t('Explore GitHub', 'GitHub-Suche')}
              onClick={() => dialog('search')}
            >
              <Search />
              {t('Explore GitHub', 'GitHub-Suche')}
            </button>
          </div>
        </section>
        {v === 'explore' && !usable(1) && (
          <div className="sampleNote">
            {t('First measurements from ', 'Erste Messungen vom ')}
            {date(Math.min(...all.map((p) => p.history[0][0])), de)}.{' '}
            {t(
              'More time windows unlock as new readings arrive.',
              'Weitere Zeitfenster erscheinen mit passenden Messpunkten.',
            )}
          </div>
        )}
        <div className="filters">
          <div className="topicBar">
            <button
              className={!topic ? 'selected' : ''}
              onClick={() => {
                tag('');
                pageTo(0);
              }}
            >
              <Layers3 />
              {t('All topics', 'Alle Themen')}
            </button>
            {topics.map((key, i) => (
              <button
                key={key}
                className={topic === key ? 'selected' : ''}
                onClick={() => {
                  tag(topic === key ? '' : key);
                  pageTo(0);
                }}
              >
                <i style={{ background: colors[i] }} />
                {names[i]}
              </button>
            ))}
          </div>
          <label className={'language ' + (lang ? 'enabled' : '')}>
            <SlidersHorizontal />
            <select
              aria-label={t('Language', 'Sprache')}
              value={lang}
              onChange={(e) => {
                chooseLang(e.target.value);
                pageTo(0);
              }}
            >
              <option value="">{t('All languages', 'Alle Sprachen')}</option>
              {Array.from(new Set(baseRows.map((p) => p.language).filter(Boolean)))
                .sort()
                .map((k) => (
                  <option key={k}>{k}</option>
                ))}
            </select>
          </label>
        </div>
        {(query || !changes) && (
          <div className="explanation">
            {query && (
              <button onClick={() => filter('')}>
                {query}
                <X />
              </button>
            )}
            {subtitle}
            {isX && Object.values(xdata)[0] && <span>{Object.values(xdata)[0].start} UTC + 7d</span>}
          </div>
        )}
        {!rows.length ? (
          <div className="empty">
            <Radio />
            <h2>
              {!watch.length && isWatch
                ? t('Your watchlist is empty', 'Deine Merkliste ist leer')
                : t('No matching projects', 'Keine passenden Projekte')}
            </h2>
            <p>
              {isWatch
                ? t(
                    'Save a repository to track it on this device.',
                    'Speichere ein Projekt auf diesem Gerät.',
                  )
                : t(
                    'Reset filters or search for a new topic.',
                    'Setze die Filter zurück oder suche ein Thema.',
                  )}
            </p>
            <button className="primary" onClick={() => to('explore')}>
              {t('Browse all projects', 'Alle Projekte ansehen')}
            </button>
          </div>
        ) : (
          <>
            <div className="workspace">
              <section className={'panel map ' + (full ? 'expand' : '')}>
                <div className="panelHead">
                  <h2>
                    <Scan />
                    {t('Signal radar', 'Signalradar')}
                  </h2>
                  <em>{board.length}</em>
                  <button
                    className="icon"
                    aria-label={t('How to read the radar', 'So liest du den Radar')}
                    onClick={() => dialog('methods')}
                  >
                    <Info />
                  </button>
                  <span className="spacer" />
                  <span className="quiet key">{scoreName(effective)} ↗</span>
                  <button
                    className="icon"
                    aria-label={t('Expand', 'Vergrössern')}
                    onClick={() => zoom(!full)}
                  >
                    {full ? <Shrink /> : <Expand />}
                  </button>
                </div>
                <Radar
                  rows={board}
                  metric={effective}
                  focus={hovering}
                  topic={topic}
                  choose={detail}
                  hover={hovered}
                  de={de}
                />
                <button className="readout" onClick={() => detail(hovering)}>
                  <i
                    style={{ background: colors[Math.max(0, topics.indexOf(topic || hovering.tags[0]))] }}
                  />
                  <b>{hovering.name}</b>
                  <span className="spacer" />
                  <strong>{showVal(hovering)}</strong>
                  <small>{scoreName(effective)}</small>
                  <ArrowRight />
                </button>
              </section>
              <section className="panel leaders">
                <div className="panelHead">
                  <h2>
                    <TrendingUp />
                    {isWatch
                      ? t('Saved projects', 'Gemerkt')
                      : isSocial || isX
                        ? t('Most discussed', 'Meistdiskutiert')
                        : isCustom
                          ? t('Most stars', 'Meiste Stars')
                          : t('Top movers', 'Aufsteiger')}
                  </h2>
                  <span className="spacer" />
                  <small>{changes && interval ? interval : scoreName(effective)}</small>
                </div>
                <div className="ranking">
                  {board.slice(0, 5).map((p, i) => (
                    <div
                      className={'rank ' + (hovering?.uid === p.uid ? 'on' : '')}
                      key={p.uid}
                      onMouseEnter={() => hovered(p)}
                      onMouseLeave={() => hovered(undefined)}
                    >
                      <button onClick={() => detail(p)}>
                        <em>{String(i + 1).padStart(2, '0')}</em>
                        <Avatar p={p} />
                        <span className="who">
                          <strong>{repo(p)}</strong>
                          <small>{p.name.split('/')[0]}</small>
                        </span>
                        <span className="amount">
                          <b className={p[effective]! < 0 ? 'neg' : ''}>{showVal(p)}</b>
                          <small>{effective === 'stars' ? p.language : num(p.stars, de) + ' ★'}</small>
                        </span>
                        <span className="meter">
                          <i
                            style={{
                              width: (100 * Math.abs(p[effective] ?? 0)) / max + '%',
                              background: colors[Math.max(0, topics.indexOf(topic || p.tags[0]))],
                            }}
                          />
                        </span>
                      </button>
                      {pin(p)}
                    </div>
                  ))}
                </div>
                {board.length > 1 ? (
                  <button className="footAction" onClick={compareLeader}>
                    <Scale />
                    {t('Compare top two', 'Top 2 vergleichen')}
                    <ArrowRight />
                  </button>
                ) : (
                  <button className="footAction" onClick={() => detail(lead)}>
                    {t('View details', 'Details ansehen')}
                    <ArrowRight />
                  </button>
                )}
              </section>
            </div>
            {changes && lead.base && (
              <button className="insight" onClick={() => detail(lead, 'share')}>
                <Activity />
                <span>
                  <b>{repo(lead)}</b>
                  {' · '}
                  <strong>{signed(leadDetail, de)}</strong>
                  {t(' net stars and ', ' Stars netto und ')}
                  <strong>{signed(lead.forkDelta || 0, de)}</strong>
                  {t(' net forks in ', ' Forks netto in ')}
                  {Math.round((lead.now - lead.base[0]) / 3600)} {t('hours.', 'Stunden.')}
                </span>
                <span className="spacer" />
                <Share2 />
                <b>{t('Share', 'Teilen')}</b>
              </button>
            )}
            <section className="panel directory" id="table">
              <div className="panelHead">
                <h2>{t('All results', 'Ergebnisse')}</h2>
                <em>{rows.length}</em>
                <span className="spacer" />
                <button className="secondary tiny" onClick={() => dialog('methods')}>
                  <Info />
                  {t('Method', 'Methode')}
                </button>
                <button
                  className="secondary tiny"
                  onClick={() =>
                    download(
                      new Blob([asCSV(ordered, xdata)], { type: 'text/csv' }),
                      'Wealthior-Radar.csv',
                    )
                  }
                >
                  <Download />
                  CSV
                </button>
              </div>
              <div className="tablewrap">
                <table>
                  <thead>
                    <tr>
                      {(
                        [
                          ['name', t('Repository', 'Projekt')],
                          ['stars', 'Stars'],
                          ['delta', t('Net stars', 'Stars netto')],
                          ['percent', t('Growth', 'Wachstum')],
                          ['forks', 'Forks'],
                          ['points', 'HN pts'],
                          ['posts', 'X · 7d'],
                        ] as [Order, string][]
                      ).map(([k, label]) => (
                        <th key={k}>
                          <button
                            className={order === k ? 'active' : ''}
                            onClick={() => {
                              flip(order === k ? !asc : k === 'name');
                              sort(k);
                              pageTo(0);
                            }}
                          >
                            {label}
                            {order === k && asc ? <ArrowUp /> : <ArrowDown />}
                          </button>
                        </th>
                      ))}
                      <th>{t('Actions', 'Aktionen')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ordered.slice(current * 10, current * 10 + 10).map((p) => (
                      <tr key={p.uid} onClick={() => detail(p)}>
                        <td>
                          <button className="cellName">
                            <Avatar p={p} />
                            <span className="who">
                              <strong>{repo(p)}</strong>
                              <small>
                                {p.name.split('/')[0]}
                                {p.language ? ' · ' + p.language : ''}
                              </small>
                            </span>
                          </button>
                        </td>
                        <td>{num(p.stars, de)}</td>
                        <td className={p.delta == null ? 'quiet' : p.delta < 0 ? 'neg' : 'pos'}>
                          {has(p.delta) ? signed(p.delta, de) : t('Pending', 'Offen')}
                        </td>
                        <td>{format(p.percent, de)}</td>
                        <td>{num(p.forks, de)}</td>
                        <td>{p.hn.length ? num(p.points, de) : '·'}</td>
                        <td>
                          {p.posts ?? (
                            <button
                              className="inlineX"
                              title={t('Add X data', 'X-Daten hinzufügen')}
                              onClick={(e) => {
                                e.stopPropagation();
                                openX(p);
                              }}
                            >
                              +
                            </button>
                          )}
                        </td>
                        <td>
                          <div className="actions">
                            {pin(p)}
                            <button
                              className="icon"
                              aria-label={t('Compare ', 'Vergleichen ') + p.name}
                              onClick={(e) => {
                                e.stopPropagation();
                                detail(p, 'compare');
                              }}
                            >
                              <Scale />
                            </button>
                            <a
                              onClick={(e) => e.stopPropagation()}
                              className="icon"
                              href={github(p)}
                              target="_blank"
                              rel="noreferrer"
                              aria-label="GitHub"
                            >
                              <ArrowUpRight />
                            </a>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="pagination">
                <small>
                  {t('Page', 'Seite')} {current + 1} / {Math.ceil(rows.length / 10)}
                </small>
                <button
                  className="icon"
                  aria-label={t('Previous', 'Zurück')}
                  disabled={current === 0}
                  onClick={() => pageTo(current - 1)}
                >
                  <ChevronLeft />
                </button>
                <button
                  className="icon"
                  disabled={(current + 1) * 10 >= rows.length}
                  aria-label={t('Next', 'Weiter')}
                  onClick={() => pageTo(current + 1)}
                >
                  <ChevronRight />
                </button>
              </div>
            </section>
          </>
        )}
        <footer>
          <a href="https://labs.wealthior-group.ch" target="_blank" rel="noreferrer">
            Wealthior Labs <ArrowUpRight />
          </a>
          <a target="_blank" rel="noreferrer" href="https://github.com/wealthior/wealthior-radar">
            GitHub ↗
          </a>
          <button onClick={() => dialog('methods')}>
            {t('Sources & privacy', 'Quellen und Datenschutz')}
          </button>
          <a href="./classic/index.html#replay">
            <Clock />
            {t('Historical replay', 'Zeitreise')} 2025
          </a>
          <a href="./classic/index.html">{t('Classic radar', 'Klassischer Radar')}</a>
        </footer>
      </main>

      {modal && (
        <Modal key={modal} title={panes[modal]} close={close}>
          {modal === 'search' && (
            <SearchPanel
              rows={all}
              t={t}
              filter={openQuery}
              choose={detail}
              githubResult={(items, q) => {
                term(q);
                remote(items);
                to('custom');
              }}
            />
          )}
          {modal === 'x' && (
            <XImport
              t={t}
              r={selected}
              rows={[...board, ...list.filter((p) => !board.some((b) => b.uid === p.uid))]}
              x={xdata}
              update={(m) => {
                putX(m);
                if (!save('xcounts', m)) notify(t('Session only', 'Nur in dieser Sitzung'));
                if (Object.keys(m).length && all.some((p) => m[p.name])) to('x');
                else if (isX) to('explore');
                else {
                  close();
                  notify(t('Local counts updated', 'Lokale Zahlen aktualisiert'));
                }
              }}
            />
          )}
          {modal === 'details' && (
            <>
              <div className="profile">
                <Avatar p={selected} large />
                <div className="who">
                  <strong>{repo(selected)}</strong>
                  <small>
                    {selected.language}{' '}
                    {selected.license && selected.license !== 'NOASSERTION'
                      ? '· ' + selected.license
                      : ''}
                  </small>
                </div>
                <span className="spacer" />
                {pin(selected)}
                <a href={github(selected)} className="secondary" target="_blank" rel="noreferrer">
                  GitHub <ExternalLink />
                </a>
              </div>
              {!!selected.description && <p dir="auto">{selected.description}</p>}
              <div className="numbers">
                <span>
                  <small>Stars</small>
                  <b>{num(selected.stars, de)}</b>
                </span>
                <span>
                  <small>Forks</small>
                  <b>{num(selected.forks, de)}</b>
                </span>
                <span>
                  <small>{t('Net stars', 'Stars netto')}</small>
                  <b className={selected.delta == null ? '' : selected.delta < 0 ? 'neg' : 'pos'}>
                    {has(selected.delta) ? signed(selected.delta, de) : t('Pending', 'Offen')}
                  </b>
                </span>
              </div>
              <small>
                {selected.base ? stamp(selected.base[0], de) + ' → ' : ''}
                {stamp(selected.now, de)}
              </small>
              {message && <small role="status">{message}</small>}
              {isWatch && (
                <button className="secondary" onClick={() => refresh(selected)} disabled={checking}>
                  <RefreshCw />
                  {checking ? t('Updating…', 'Lade…') : t('Check GitHub now', 'Jetzt bei GitHub prüfen')}
                </button>
              )}
              <History p={selected} de={de} />
              <div className="projectMeta">
                {t('Created', 'Erstellt')} {selected.created} · {t('Last push', 'Letzter Push')}{' '}
                {selected.pushed || '?'}
                {selected.release && (
                  <a
                    className="textlink"
                    href={github(selected) + '/releases'}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {t('Latest release', 'Letzte Version')} · {selected.release.tagName}
                    <ArrowUpRight />
                  </a>
                )}
              </div>
              <Social p={selected} t={t} x={xdata} openX={() => openX(selected)} />
              <div className="actions">
                <button className="secondary" onClick={() => dialog('compare')}>
                  <Scale />
                  {t('Compare', 'Vergleichen')}
                </button>
                <button className="primary" onClick={() => dialog('share')}>
                  <Share2 />
                  {t('Share', 'Teilen')}
                </button>
              </div>
            </>
          )}
          {modal === 'compare' && alternate && (
            <Compare
              p={selected}
              q={alternate}
              options={list}
              change={(b) => second(b.name)}
              t={t}
              de={de}
              show={() => detail(alternate)}
              share={() => dialog('pair')}
            />
          )}
          {(modal === 'share' || modal === 'pair') && (
            <Share
              t={t}
              a={selected}
              b={modal === 'pair' ? alternate : undefined}
              link={linkFor(selected, modal === 'pair' ? alternate : undefined)}
              de={de}
            />
          )}
          {modal === 'methods' && (
            <>
              <h3>{t('How to read the radar', 'So liest du den Radar')}</h3>
              <p>
                {t(
                  'Each dot is a repository. Colour and sector indicate a topic. Larger dots have more total stars. Positive scores sit farther out on a logarithmic scale. Zero and negative scores stay in the inner ring. The table shows exact values.',
                  'Jeder Punkt ist ein Projekt. Farbe und Sektor zeigen das Thema, die Grösse zeigt die Star-Zahl. Positive Werte liegen auf einer logarithmischen Skala weiter aussen. Null und negative Werte bleiben im inneren Ring. Die Tabelle zeigt die genauen Werte.',
                )}
              </p>
              <h3>{t('Measured change', 'Gemessene Veränderung')}</h3>
              <p>
                {t(
                  'Net stars = latest count minus an earlier count. Growth divides that difference by the earlier count. Time windows require an observation within four hours of the target. All time starts at each project’s oldest retained reading, up to 35 days. No baseline means pending, never zero.',
                  'Stars netto = letzter Stand minus früherer Stand. Wachstum ist diese Differenz geteilt durch den früheren Stand. Zeitfenster brauchen einen Messpunkt mit höchstens vier Stunden Abweichung. Gesamt beginnt beim ältesten verfügbaren Stand pro Projekt, bis zu 35 Tage zurück. Ohne Vergleichswert bleibt die Änderung offen.',
                )}
              </p>
              <small>
                GitHub · {stamp(feed.stamp, de)} · {all.filter((p) => p.base).length} / {all.length}{' '}
                {t('comparable', 'mit Vergleichswert')}
              </small>
              <h3>{t('Sample and limitations', 'Auswahl und Grenzen')}</h3>
              <p>
                {t(
                  'The first 100 public projects come from the top 20 by stars in each of six topics, deduplicated on 19 December 2026. New candidates include smaller and recently created projects. A curated sample can miss projects. Stars and forks do not establish real usage, security or quality. Descriptions are the authors’ claims.',
                  'Die ersten 100 öffentlichen Projekte stammen aus den Top 20 nach Stars je Thema vom 19. Dezember 2026, bereinigt um Mehrfachtreffer. Kleinere und junge Projekte ergänzen die Auswahl. Die Stichprobe ist unvollständig. Stars und Forks belegen weder Nutzung noch Sicherheit oder Qualität. Beschreibungen stammen von den Autoren.',
                )}
              </p>
              <p>
                {t(
                  'Hacker News points come from direct GitHub links in up to 1,000 recent submissions over seven days via Algolia. A missing match does not rule out other discussions.',
                  'HN-Punkte stammen aus direkten GitHub-Links in bis zu 1’000 aktuellen Beiträgen aus sieben Tagen über Algolia. Weitere Diskussionen sind möglich.',
                )}
              </p>
              <small>
                Hacker News · {feed.hnAt ? stamp(feed.hnAt, de) : t('Unavailable', 'Nicht verfügbar')}
              </small>
              <h3>{t('Your device, your keys', 'Dein Gerät, deine Schlüssel')}</h3>
              <p>
                {t(
                  'No Radar login or analytics. Your watchlist and imported counts stay in this browser. Avatars load from GitHub. Manual searches and watchlist checks go directly to GitHub. X is optional. Its app-only token is entered locally, never in this site. Link counts exclude reposts.',
                  'Kein Radar-Login oder Tracking. Merkliste und importierte Zahlen bleiben in diesem Browser. Avatare kommen von GitHub. Suchanfragen und manuelle Abgleiche gehen direkt an GitHub. X ist optional. Das App-Token bleibt im lokalen Abruf. Die Linkzahlen schliessen Reposts aus.',
                )}
              </p>
              <div className="actions">
                <a
                  className="textlink"
                  href="https://docs.github.com/en/graphql"
                  target="_blank"
                  rel="noreferrer"
                >
                  GitHub API ↗
                </a>
                <a
                  className="textlink"
                  href="https://hn.algolia.com/api"
                  target="_blank"
                  rel="noreferrer"
                >
                  HN API ↗
                </a>
                <a className="textlink" href="./radar_x.txt" target="_blank" rel="noreferrer">
                  {t('X source', 'X-Code')} ↗
                </a>
              </div>
            </>
          )}
        </Modal>
      )}
      {!modal && message && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
    </>
  );
}
const root = createRoot(document.getElementById('app')!);
async function boot() {
  try {
    const file = await fetch('./feed.json', { cache: 'no-cache' });
    if (!file.ok) throw Error('Feed unavailable');
    const feed = checkedFeed(await file.json());
    root.render(<App feed={feed} />);
  } catch {
    root.render(
      <div className="empty">
        <h2>Unable to load the radar</h2>
        <button className="primary" onClick={() => location.reload()}>
          Reload
        </button>
        <a href="./classic/index.html">Open the archived dataset</a>
      </div>,
    );
  }
}
boot();
