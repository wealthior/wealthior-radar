'use strict';
const $ = (id) => document.getElementById(id),
  C = RadarCore;
const ico = {
  radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12l8-8"/>',
  mark: '<path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4z"/>',
  db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',
  search: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 4.5 2.6c-1.2.6-1.5 1-1.5 2.4m0 3v.1"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.2"/>',
  date: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v5m10-5v5M3 11h18"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  github:
    '<path fill="currentColor" stroke="none" d="M12 1C5.85 1 1 5.9 1 12c0 4.87 3.14 9 7.52 10.45.55.1.75-.24.75-.53v-2c-3.06.66-3.71-1.3-3.71-1.3-.5-1.26-1.22-1.6-1.22-1.6-1-.68.08-.66.08-.66 1.11.07 1.69 1.14 1.69 1.14.98 1.68 2.57 1.2 3.2.92.1-.72.38-1.2.7-1.48-2.45-.28-5.02-1.22-5.02-5.45 0-1.2.42-2.2 1.14-2.97-.12-.28-.5-1.4.1-2.92 0 0 .93-.3 3.03 1.14a10.55 10.55 0 0 1 5.5 0C16.85 5.3 17.78 5.6 17.78 5.6c.6 1.52.22 2.64.1 2.92.72.77 1.14 1.77 1.14 2.97 0 4.24-2.58 5.16-5.04 5.44.4.35.76 1.01.76 2.04v2.95c0 .3.2.64.76.53A11 11 0 0 0 23 12C23 5.9 18.1 1 12 1z"/>',
  x: '<path d="M3 3h5.6L21 21h-5.6zM3 21l7.2-8.2m3.5-4L19 3"/>',
  all: '<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
  agents:
    '<path d="M12 3v4m-9 5H1m22 0h-2"/><rect x="3" y="7" width="18" height="13" rx="4"/><path d="M9 12v2m6-2v2m-5 3h4"/>',
  models: '<path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M7 5l9 5"/>',
  tools: '<path d="m7 6-5 6 5 6m10-12 5 6-5 6M14 4l-4 16"/>',
  web: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 9h20M9 9v11"/>',
  infra:
    '<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 6.5h1M7 17.5h1"/>',
  media: '<path d="M2 10v4m5-9v14m5-17v20m5-16v12m5-9v6"/>',
  more: '<path stroke-width="3.5" d="M5 12h.1m6.9 0h.1m6.9 0h.1"/>',
  sliders:
    '<path d="M3 6h4m4 0h10M3 18h9m4 0h5M3 12h11m4 0h3"/><circle cx="9" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="14" cy="18" r="2"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  full: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  play: '<path fill="currentColor" d="M7 4v16l13-8z"/>',
  pause: '<path stroke-width="4" d="M8 5v14m8-14v14"/>',
  trend: '<path d="m2 17 7-7 4 4 9-10m-7 0h7v7"/>',
  list: '<path d="M8 5h13M8 12h13M8 19h13M3 5h.2M3 12h.2M3 19h.2"/>',
  export: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  star: '<path d="m12 2 3 6.5 7 1-5 5 1.2 7L12 18l-6.2 3.5 1.2-7-5-5 7-1z"/>',
  share:
    '<circle cx="6" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.5 10.5 7-4m-7 7 7 4"/>',
  tick: '<path d="m4 12 5 5L20 6"/>',
  live: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-6 4-6 14 0 18 6-4 6-14 0-18"/>',
};
function icon(k, s = 17, fill = false) {
  return (
    '<svg aria-hidden="true" width="' +
    s +
    '" height="' +
    s +
    '" viewBox="0 0 24 24" fill="' +
    (fill ? 'currentColor' : 'none') +
    '" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round">' +
    ico[k] +
    '</svg>'
  );
}
const esc = (x) =>
  String(x).replace(
    /[&<>"']/g,
    (v) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[v],
  );
const loadKey = (k, def) => {
  try {
    return JSON.parse(localStorage.getItem('wr1:' + k)) ?? def;
  } catch {
    return def;
  }
};
function save(k, v) {
  try {
    localStorage.setItem('wr1:' + k, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}
let english = loadKey('en', false),
  ds = ARCHIVE,
  tab = 'radar',
  topic = 'all',
  mode = 'gh',
  day = 111,
  days = 7,
  q = '',
  page = 0,
  sort = 'volume',
  dir = -1,
  group = -1,
  floor = 0,
  signals = {},
  filtered = [],
  all = [],
  view = [],
  focusID = '',
  timer = 0;
let saved = new Set(loadKey('watch', []));
const t = (de, en) => (english ? en : de);
const topicLabels = () => ({
  all: t('Alle Themen', 'All topics'),
  agents: 'AI Agents',
  models: t('KI-Modelle', 'AI Models'),
  tools: 'Dev Tools',
  web: 'Frontend',
  infra: t('Infrastruktur', 'Infrastructure'),
  media: t('Medien', 'Media'),
  more: t('Weitere', 'Other'),
  live: t('GitHub-Suche', 'GitHub search'),
});
const names = () =>
  mode === 'gh'
    ? [t('Etabliert', 'Established'), 'Breakouts', t('Abkühlung', 'Cooling'), t('Aufsteiger', 'Rising')]
    : ['Hype', 'Breakouts', 'Quiet', 'Hidden Gems'];
const colors = ['#ae96ff', '#4defb5', '#6ca7ff', '#ffb55f'];
const nd = (v) => Math.round(v).toLocaleString(english ? 'en-US' : 'de-CH'),
  date = (i) => C.date(ds.start, i);
function pretty(i, year = false) {
  return new Date(date(i) + 'T00:00:00Z')
    .toLocaleDateString(english ? 'en-US' : 'de-CH', {
      day: 'numeric',
      month: 'short',
      year: year ? 'numeric' : undefined,
      timeZone: 'UTC',
    })
    .replace('Sept.', 'Sep.');
}
const period = () => days + t('T', 'D'),
  pct = (p) => (p.rate === null ? t('Neu', 'New') : (Math.round(p.rate) > 0 ? '+' : '') + nd(p.rate) + '%');
const colorRate = (p) => (p.rate === null || p.rate > 0 ? 'pos' : p.rate < 0 ? 'neg' : 'muted');
const pill = (p) =>
  p.group < 0 || p.empty
    ? '<span class="muted">N/A</span>'
    : '<span class="pill" style="--tone:' + colors[p.group] + '">' + names()[p.group] + '</span>';
const button = (action, title, content, active = false, extra = '') =>
  '<button class="' +
  (active ? 'active' : '') +
  '" aria-label="' +
  esc(title) +
  '" aria-pressed="' +
  active +
  '" data-act="' +
  action +
  '" ' +
  extra +
  '>' +
  content +
  '</button>';
function ib(id, k, label, size = 17) {
  let el = $(id);
  el.innerHTML = icon(k, size);
  el.title = label;
  el.setAttribute('aria-label', label);
}
function renderControls() {
  document.documentElement.lang = english ? 'en' : 'de';
  $('nav').innerHTML = [
    ['discover', t('Entdecken','Explore')],
    ['radar', t('Zeitreise','Replay')],
    ['mark', t('Merkliste', 'Watchlist')],
    ['db', t('Datenquellen', 'Data sources')],
  ]
    .map(([id, label]) => button(id, label, icon(id==='discover'?'github':id==='radar'?'date':id) + label, id === tab, 'title="' + label + '"'))
    .join('');
  $('quick').innerHTML = icon('search', 18) + t('Projekt suchen', 'Search projects') + '<kbd>⌘ K</kbd>';
  $('quick').setAttribute('aria-label', t('Projekt suchen', 'Search projects'));
  $('lang').textContent = english ? 'DE' : 'EN';
  $('lang').title = english ? 'Deutsch' : 'English';
  ib('help', 'help', t('Anleitung', 'How to use'), 20);
  $('title').textContent = tab === 'mark' ? t('Merkliste', 'Watchlist') : t('Zeitreise', 'Historical replay');
  $('source').innerHTML =
    icon(ds === ARCHIVE ? 'db' : 'github', 14) +
    (ds === ARCHIVE ? t('Archiv', 'Archive') : t('Suche', 'Search')) +
    ' · ' +
    pretty(111, true) +
    icon('down', 14);
  $('mode').innerHTML =
    button('gh', 'GitHub', icon('github', 16) + 'GitHub', mode === 'gh') +
    button('x', 'GitHub + X', icon('x', 14) + ' + GitHub', mode === 'x');
  $('period').innerHTML = [7, 30, 90]
    .map((d) =>
      button('period', d + t(' Tage', ' days'), d + t('T', 'D'), d === days, 'data-v="' + d + '"'),
    )
    .join('');
  $('topics').innerHTML =
    Object.entries(topicLabels())
      .filter(([k]) => (ds === ARCHIVE ? k !== 'live' : k === 'all'))
      .map(([k, label]) => button('topic', label, icon(k, 16) + label, k === topic, 'data-v="' + k + '"'))
      .join('') + (ds === ARCHIVE ? '' : button('search', 'GitHub', icon('github') + esc(ds.query), true));
  $('filters').innerHTML = icon('sliders', 16) + t('Filter', 'Filters');
  $('filters').classList.toggle('active', group !== -1 || floor > 0);
  $('filters').setAttribute('aria-label', t('Filter', 'Filters'));
  $('mapTitle').textContent = t('Signalkarte', 'Signal map');
  ib('info', 'info', t('Achsen und Signale', 'Axes and signals'), 16);
  ib('minus', 'minus', t('Verkleinern', 'Zoom out'));
  ib('plus', 'plus', t('Vergrössern', 'Zoom in'));
  ib(
    'full',
    $('map').classList.contains('full') ? 'close' : 'full',
    t('Vollbild umschalten', 'Toggle full screen'),
    15,
  );
  $('resetZoom').textContent = t('Zurücksetzen', 'Reset zoom');
  $('range').min = C.minIndex(days);
  $('range').setAttribute('aria-label', t('Stichtag', 'Cut-off'));
  $('axes').innerHTML =
    '<span class="axis y">' +
    (mode === 'x' ? t('X-Posts', 'X posts') : t('GitHub-Stars', 'GitHub stars')) +
    ' · ' +
    period() +
    '</span><span class="axis x">' +
    t('GitHub-Wachstum', 'GitHub growth') +
    ' (%)</span>';
  $('groups').innerHTML = names()
    .map((n, i) => '<span class="quad" style="--tone:' + colors[i] + '">' + n + '</span>')
    .join('');
  $('hot').innerHTML = icon('trend', 20);
  $('movtitle').textContent = 'Top Movers';
  ib('movtip', 'info', t('Rangliste erklärt', 'How ranking works'), 16);
  $('movdate').textContent = period() + ' · %';
  $('goto').innerHTML = icon('list', 16) + t('Alle Projekte ansehen', 'View all projects');
  $('dir').textContent = t('Projekte', 'Projects');
  $('sg').innerHTML = icon('search', 16);
  $('find').placeholder = t('Projekte filtern', 'Filter projects');
  $('find').setAttribute('aria-label', $('find').placeholder);
  $('find').value = q;
  $('export').innerHTML = icon('export', 16) + 'CSV';
  $('credit').textContent =
    'Wealthior Labs   /   ' +
    (ds === ARCHIVE ? 'GH Archive · ClickHouse' : 'GitHub REST API') +
    '   /   UTC';
  $('foothelp').textContent = t('Methodik und Grenzen', 'How it works');
  renderPlay();
}
function renderPlay() {
  ib(
    'play',
    timer ? 'pause' : 'play',
    timer ? t('Pausieren', 'Pause') : t('Zeitverlauf abspielen', 'Play timeline'),
    16,
  );
}
function matches(p, query) {
  const alias = {
    models: 'models llm ki modelle ai',
    agents: 'agents ai agent automation',
    web: 'web frontend',
    infra: 'infrastructure infrastruktur',
    tools: 'development developer dev tools',
    media: 'medien media',
  };
  const s = [p.id, p.terms, ...p.tags.map((k) => alias[k] ?? topicLabels()[k])]
    .join(' ')
    .toLowerCase()
    .replace(/[-_/]/g, ' ');
  return query
    .toLowerCase()
    .trim()
    .replace(/[-_/]/g, ' ')
    .split(/\s+/)
    .every((v) => s.includes(v));
}
function update() {
  all = C.score(ds, day, days, signals, mode);
  filtered = all.filter(
    (p) =>
      (tab !== 'mark' || saved.has(p.id)) &&
      (topic === 'all' || p.tags.includes(topic)) &&
      (mode !== 'x' || p.posts !== null) &&
      matches(p, q) &&
      p.volume >= floor &&
      (group < 0 || (!p.empty && p.group === group)),
  );
  const active = filtered.filter((p) => !p.empty);
  $('range').value = day;
  $('range').setAttribute('aria-valuetext', pretty(day, true));
  $('today').innerHTML = pretty(day, true) + '<small>' + t('Stichtag · UTC', 'Cut-off · UTC') + '</small>';
  let hints = [];
  if (q) hints.push(t('Suche', 'Search') + ' «' + esc(q) + '»');
  if (floor) hints.push('Min. ' + floor + ' stars');
  if (group >= 0) hints.push(names()[group]);
  if (tab === 'mark' && ds !== ARCHIVE) hints.push(t('Nur im aktuellen Datensatz', 'Current dataset only'));
  const clear = hints.length
    ? '<button data-act="clear">' + t('Filter löschen', 'Clear filters') + '</button>'
    : '';
  if (mode === 'x')
    hints.push(
      t('X-Daten lokal · vollständige Projekte', 'Local X data · complete projects') +
        ' ' +
        all.filter((p) => p.posts !== null).length +
        '/' +
        all.length +
        ' <button data-act="importX">' +
        t('Import verwalten', 'Manage import') +
        '</button>',
    );
  if (ds !== ARCHIVE)
    hints.push(
      t('Neue Repositories · verbleibende Stars', 'New repositories · retained stars') +
        ' <button data-act="archive">' +
        t('Zum Archiv', 'Use archive') +
        '</button>',
    );
  $('messages').innerHTML = hints.length
    ? '<div class="notice">' + hints.join(' · ') + clear + '</div>'
    : '';
  const label = active.length
    ? t('Interaktive Signalkarte', 'Interactive signal map')
    : t('Keine Einträge', 'No entries');
  $('radar').setAttribute(
    'aria-label',
    label +
      ' · ' +
      active.length +
      ' ' +
      (active.length === 1
        ? t('Projekt. Daten in der Tabelle.', 'project. Data in table.')
        : t('Projekte. Daten in der Tabelle.', 'projects. Data in table.')),
  );
  $('empty').hidden = !!active.length;
  if (!active.length)
    $('empty').innerHTML =
      icon('radar', 32) +
      (tab === 'mark' && !saved.size
        ? t('Speichere Projekte über das Lesezeichen.', 'Bookmark projects to track them here.')
        : t('Keine Signale für diese Auswahl.', 'No signals match these filters.')) +
      '<button class="light" data-act="home">' +
      t('Alle Projekte', 'All projects') +
      '</button>';
  renderLeaders();
  renderTable();
  drawRadar(active);
  drawTimeline();
}
function render() {
  renderControls();
  update();
}
function avatar(p) {
  const custom = {
    scira: ['#344bea', 'search'],
    'UI-TARS-desktop': ['#204396', 'agents'],
    STAR: ['#6e4abd', 'star'],
    aya: ['#d94b35', 'all'],
    pangolin: ['#16654c', 'models'],
    TabPFN: ['#774ca4', 'tools'],
    union: ['#076893', 'infra'],
    'Roo-Code': ['#3158a6', 'tools'],
    'cherry-studio': ['#b33950', 'media'],
    smolagents: ['#a16c16', 'agents'],
  };
  const v = custom[p.name];
  const n = [...p.id].reduce((a, b) => (a * 31 + b.charCodeAt(0)) % 360, 0);
  return (
    '<span class="avatar" style="--av:' +
    (v ? v[0] : 'hsl(' + n + ' 47% 34%)') +
    '">' +
    (v ? icon(v[1], 21) : esc(p.name.slice(0, 1).toUpperCase())) +
    '</span>'
  );
}
function who(p) {
  return (
    '<span class="who">' +
    avatar(p) +
    '<span><b>' +
    esc(p.name) +
    '</b><small>' +
    esc(p.owner) +
    '</small></span></span>'
  );
}
let chartId = 0;
function spark(p) {
  let a = p.recent,
    max = Math.max(1, ...a),
    min = Math.min(...a),
    col = p.rate === null || p.rate >= 0 ? '#50e8b3' : '#ff887a';
  const pts = a.map((v, i) => [(i * 100) / (a.length - 1), 29 - ((v - min) / Math.max(1, max - min)) * 25]);
  let d = 'M' + pts[0].join(',');
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = pts[i],
      [px, py] = pts[i - 1],
      h = (x - px) * 0.39;
    d += ' C' + (px + h) + ' ' + py + ' ' + (x - h) + ' ' + y + ' ' + x + ' ' + y;
  }
  const id = 'g' + ++chartId;
  return (
    '<svg class="spark" aria-hidden="true" viewBox="0 0 100 35" preserveAspectRatio="none"><defs><linearGradient id="' +
    id +
    '" x2="0" y2="1"><stop stop-color="' +
    col +
    '" stop-opacity=".23"/><stop offset="1" stop-color="' +
    col +
    '" stop-opacity="0"/></linearGradient></defs><path d="' +
    d +
    ' L100 35H0Z" fill="url(#' +
    id +
    ')"/><path d="' +
    d +
    '" stroke="' +
    col +
    '" stroke-width="1.7" vector-effect="non-scaling-stroke" fill="none"/></svg>'
  );
}
function renderLeaders() {
  const top = filtered
    .filter(
      (p) => p.rate > 0 && p.expected >= (ds === ARCHIVE ? 10 : 1) && p.volume >= (ds === ARCHIVE ? 20 : 2),
    )
    .sort((a, b) => b.rate - a.rate || b.volume - a.volume)
    .slice(0, 6);
  topId = top[0]?.id;
  $('leaders').style.gridTemplateRows = 'repeat(' + Math.max(6, top.length) + ',1fr)';
  $('leaders').innerHTML =
    top
      .map(
        (p) =>
          '<button class="mover" data-id="' +
          p.id +
          '" data-act="project">' +
          who(p) +
          spark(p) +
          '<span class="pct pos">' +
          pct(p) +
          '</span></button>',
      )
      .join('') ||
    '<div class="blank">' +
      t('Keine Projekte mit ausreichend Wachstum.', 'No qualifying gainers.') +
      '</div>';
}
function renderTable() {
  $('count').textContent = filtered.length;
  const col = [
    ['name', t('Projekt', 'Project')],
    ['group', t('Signal', 'Signal')],
    ['volume', t('Stars', 'Stars') + ' · ' + period()],
    ['rate', t('Wachstum', 'Growth')],
    ['posts', 'X-Posts'],
    ['', t('Verlauf', 'History')],
  ];
  $('cols').innerHTML =
    '<tr><th>#</th>' +
    col
      .map(
        ([k, label]) =>
          '<th>' +
          (k
            ? button(
                'sort',
                label,
                label + (sort === k ? icon(dir < 0 ? 'down' : 'up', 13) : ''),
                sort === k,
                'data-v="' + k + '"',
              )
            : label) +
          '</th>',
      )
      .join('') +
    '<th></th></tr>';
  view = filtered.slice().sort((a, b) => {
    let x = a[sort],
      y = b[sort];
    if (x === null || y === null) return (x === null) - (y === null);
    return (
      dir * (typeof x === 'string' ? x.localeCompare(y) : x - y) ||
      b.volume - a.volume ||
      a.id.localeCompare(b.id)
    );
  });
  const max = Math.max(0, Math.ceil(view.length / 10) - 1);
  page = Math.min(page, max);
  $('rows').innerHTML =
    view
      .slice(page * 10, page * 10 + 10)
      .map(
        (p, i) =>
          '<tr data-id="' +
          p.id +
          '" data-act="project"><td class="numbers muted">' +
          (page * 10 + i + 1) +
          '</td><td><button data-act="project" data-id="' +
          p.id +
          '">' +
          who(p) +
          '</button></td><td>' +
          pill(p) +
          '</td><td class="numbers">' +
          nd(p.volume) +
          '</td><td class="pct ' +
          colorRate(p) +
          '">' +
          pct(p) +
          '</td><td class="numbers">' +
          (p.posts === null
            ? '<span class="muted" title="' + t('Keine X-Daten', 'No X data') + '">N/A</span>'
            : nd(p.posts)) +
          '</td><td>' +
          spark(p) +
          '</td><td><button class="icon ' +
          (saved.has(p.id) ? 'active' : '') +
          '" data-act="save" data-id="' +
          p.id +
          '" aria-label="' +
          t('Merkliste', 'Watchlist') +
          ' ' +
          p.id +
          '" aria-pressed="' +
          saved.has(p.id) +
          '">' +
          icon('mark', 18, saved.has(p.id)) +
          '</button></td></tr>',
      )
      .join('') ||
    '<tr><td colspan="8"><div class="blank">' +
      t('Keine passenden Projekte.', 'No matches.') +
      '</div></td></tr>';
  $('pages').innerHTML =
    '<button data-act="prev" ' +
    (page ? '' : 'disabled') +
    '>' +
    t('Zurück', 'Previous') +
    '</button><span>' +
    (page + 1) +
    ' / ' +
    (max + 1) +
    '</span><button data-act="next" ' +
    (page < max ? '' : 'disabled') +
    '>' +
    t('Weiter', 'Next') +
    '</button>';
}
