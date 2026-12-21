'use strict';
const modal = $('modal');
let onClose, toastTimer, abort;
const link = (url, label) =>
  '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + label + '</a>';
const control = (key, label, primary = false, extra = '') =>
  '<button class="' +
  (primary ? 'primary' : 'light') +
  '" data-act="' +
  key +
  '" ' +
  extra +
  '>' +
  label +
  '</button>';
function toast(msg) {
  $('toast').hidden = false;
  $('toast').textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($('toast').hidden = true), 3000);
}
function stop() {
  clearInterval(timer);
  timer = 0;
  renderPlay();
}
function show(title, body) {
  stop();
  noTip();
  abort?.abort();
  abort = null;
  modal.innerHTML =
    '<div class="dialogTop"><h2>' +
    title +
    '</h2><button class="icon" data-act="close" aria-label="' +
    t('Schliessen', 'Close') +
    '">' +
    icon('close', 21) +
    '</button></div><div class="content">' +
    body +
    '</div>';
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
function closeDialog() {
  if (modal.open) modal.close();
  abort?.abort();
  abort = null;
}
modal.addEventListener('cancel', () => {
  abort?.abort();
  abort = null;
});
function download(data, name, type = 'text/plain;charset=utf-8') {
  let a = document.createElement('a');
  a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function exportCsv() {
  const rows = [
    [
      'source',
      'start_utc',
      'end_utc',
      'repo',
      'stars',
      'prior_days',
      'prior_stars',
      'rate_pct',
      'x_url_posts',
      'category',
      'watchlist',
    ],
  ];
  for (const p of view)
    rows.push([
      ds.kind,
      date(day + 1 - days),
      date(day),
      p.id,
      p.volume,
      p.count,
      p.prev,
      p.rate === null ? '' : p.rate.toFixed(3),
      p.posts ?? '',
      p.group >= 0 && !p.empty ? names()[p.group] : '',
      +saved.has(p.id),
    ]);
  download(
    rows.map((r) => r.join(',')).join('\r\n') + '\r\n',
    'Radar-' + date(day) + '.csv',
    'text/csv;charset=utf-8',
  );
}
function clean() {
  q = '';
  floor = 0;
  group = -1;
  page = 0;
  topic = 'all';
  resetPlot();
}
function dataset(next) {
  closeDialog();
  ds = next;
  day = 111;
  mode = 'gh';
  days = 7;
  tab = 'radar';
  clean();
  signals = loadKey('x:' + signature(), {});
  render();
}
function signature() {
  return ds.start + '|' + ds.rows.map((p) => p.id).join('|');
}
function help() {
  const en = english;
  show(
    t('So liest du den Radar', 'Reading the radar'),
    '<div><h3>' +
      t('Was die Position zeigt', 'Reading the axes') +
      '</h3><p>' +
      t(
        'Weiter rechts bedeutet schnelleres Wachstum gegenüber der Vorperiode. Weiter oben bedeutet mehr Stars im gewählten Zeitraum. Grössere Punkte stehen für mehr Stars. Die Ringe dienen der Orientierung.',
        'Further right means faster growth versus the preceding period. Higher positions mean more stars in the selected window. Bigger dots have more stars. The rings are visual guides.',
      ) +
      '</p></div>' +
      '<div class="legend">' +
      [0, 1, 2, 3].map((i) => pill({ group: i })).join('') +
      '</div>' +
      '<p>' +
      t(
        'Rechts wächst die tägliche Rate, links bleibt sie gleich oder sinkt. Die obere Hälfte beginnt bei fünf Stars pro Tag. Im X-Modus beginnt sie bei durchschnittlich einem verlinkenden Post pro Tag. Die Begriffe bezeichnen nur diese vier Felder.',
        'On the right the daily rate is rising, on the left it is flat or falling. The top half starts at five stars a day or one linking post per day in X mode. Labels describe these quadrants only.',
      ) +
      '</p>' +
      '<div><h3>' +
      t('Zeitraum und Vergleich', 'Windows and comparison') +
      '</h3><p>' +
      pretty(day - days + 1, true) +
      ' / ' +
      pretty(day, true) +
      ' · UTC. ' +
      t(
        'Es zählen die letzten ' +
          days +
          ' Tage bis zum Stichtag. Verglichen wird mit den ' +
          Math.min(days, day + 1 - days) +
          ' verfügbaren Tagen direkt davor, normiert auf den Tagesdurchschnitt. Bei null vorherigen Stars bedeutet «Neu» erstmals Aktivität im Vergleich.',
        'The latest ' +
          days +
          ' days are compared with the preceding ' +
          Math.min(days, day + 1 - days) +
          ' available days using daily averages. “New” means a zero prior count.',
      ) +
      '</p></div>' +
      '<p>' +
      t(
        'Beide Achsen sind logarithmisch gestaucht. Für die Position wird auf beiden Seiten des Wachstumsverhältnisses ein Ereignis addiert. Die angezeigten Prozente sind unbereinigt. Projekte ohne Ereignisse in beiden Zeitfenstern bleiben in der Tabelle.',
        'Both axes compress large values. Chart position uses log ratios with one added on each side. Displayed percentages are unadjusted. Inactive projects remain in the table.',
      ) +
      '</p>' +
      '<div><h3>Top Movers</h3><p>' +
      t(
        'Positive Wachstumsrate, absteigend. Mindestwerte für Vorperiode und aktuellen Zeitraum',
        'Positive growth, highest first. Minimum prior equivalent and current counts',
      ) +
      ' ' +
      (ds === ARCHIVE ? '10 / 20' : '1 / 2') +
      '. ' +
      t(
        'Die kleinen Kurven zeigen tägliche Stars. Die Zeitleiste zeigt tägliche Stars für Thema, Suche und Merkliste vor dem Schwellenfilter.',
        'Sparklines show daily stars. Timeline bars show daily totals for the topic, search and watchlist before metric filters.',
      ) +
      '</p></div>' +
      '<p>' +
      t(
        'Die horizontale Achse misst Star-Aktivität. Weder Nutzung noch Qualität lassen sich daraus ableiten. Für neue Projekte kann der Vergleich durch die kurze Historie verzerrt sein.',
        'Star activity cannot establish product usage or quality. Short histories can distort rates for new releases.',
      ) +
      '</p>' +
      control('source', t('Datenquellen ansehen', 'View sources')),
  );
}
function recentHTML(rows) {
  return (
    '<div class="list">' +
    rows
      .filter((p) => C.validName(p.full_name))
      .map(
        (p) =>
          '<a class="src snapshotRow" target="_blank" rel="noopener noreferrer" href="https://github.com/' +
          esc(p.full_name) +
          '"><span><b>' +
          esc(p.full_name) +
          '</b><small>' +
          esc(p.created_at.slice(0, 10)) +
          ' · ' +
          esc(p.language || 'N/A') +
          ' · ' +
          nd(p.forks_count) +
          ' Forks</small></span><span class="numbers">' +
          nd(p.stargazers_count) +
          ' ★</span></a>',
      )
      .join('') +
    '</div>'
  );
}
function recent() {
  show(
    'AI agents · ' + t('18. Dez. 2026', 'Dec 18, 2026'),
    '<p>' +
      t(
        'Zwölf Treffer der GitHub-Suche nach «AI agents», erstellt vom 28. August bis 17. Dezember 2026. Der Suchfilter begrenzt die Ergebnisse auf 1 bis 300 Stars. Gezeigt werden Gesamtzahlen am Abfragetag und das Erstellungsdatum. Es liegen keine Tageskurven vor.',
        'Twelve results for “AI agents” created from August 28 to December 17, 2026. Limited to 1 to 300 stars. These are totals on the capture date, with creation dates. Daily histories are unavailable.',
      ) +
      '</p>' +
      recentHTML(RECENT) +
      control('source', t('Datenquellen', 'Data sources')),
  );
}
function source() {
  const src = (k, key, title, sub, sel = false) =>
    '<button class="src ' +
    (sel ? 'active' : '') +
    '" data-act="' +
    k +
    '">' +
    icon(key, 21) +
    '<span><b>' +
    title +
    '</b><small>' +
    sub +
    '</small></span></button>';
  const cached = loadKey('github', null);
  show(
    t('Datenquellen', 'Data sources'),
    '<div class="list">' +
      src(
        'archive',
        'db',
        t('Studienarchiv', 'Research archive'),
        t(
          '100 Projekte · 27. Jan. bis 18. Mai 2025 · 346’223 Ereignisse',
          '100 projects · Jan 27 to May 18, 2025 · 346,223 events',
        ),
        ds === ARCHIVE,
      ) +
      src(
        'recent',
        'agents',
        'AI agents · ' + t('18. Dez. 2026', 'Dec 18, 2026'),
        t('12 GitHub-Treffer mit Gesamtzahlen', '12 results with current totals'),
      ) +
      src(
        'searchLive',
        'github',
        t('Neue GitHub-Suche', 'New GitHub search'),
        t('Öffentliche Repositories per Stichwort suchen', 'Find recent public repositories by keyword'),
      ) +
      (cached
        ? src(
            'cached',
            'date',
            t('Letzte Suche', 'Last search') + ' · ' + esc(cached.query),
            esc(cached.start) + ' · ' + cached.rows.length + ' repos',
            ds !== ARCHIVE,
          )
        : '') +
      src(
        'importX',
        'x',
        t('X-Daten für diese Auswahl', 'X data for this selection'),
        Object.keys(signals).length +
          ' / ' +
          ds.rows.length +
          ' ' +
          t('Projekte mit importierten Daten', 'projects with imported data'),
        mode === 'x',
      ) +
      '</div>' +
      '<div><h3>' +
      t('Quellen und Grenzen', 'Sources and limitations') +
      '</h3><p>' +
      t(
        'Das Archiv zählt öffentliche WatchEvents. Entfernte Stars werden nicht abgezogen. Themen sind redaktionell zugeordnet. Die 100 Projekte wurden vor dem Beobachtungszeitraum ausgewählt. Zwei haben keine Folgeereignisse.',
        'The archive counts public WatchEvents with no subtraction for removals. Topics are manually tagged. The 100 projects were selected before the study. Two have no follow-up events.',
      ) +
      '</p></div>' +
      '<p>' +
      link('https://www.gharchive.org/', 'GH Archive') +
      ' · ' +
      link('https://clickhouse.com/docs/get-started/sample-datasets/github', 'ClickHouse') +
      ' · ' +
      link('https://github.com/igrigorik/gharchive.org/issues/310', t('Archivlücken', 'Coverage')) +
      '</p>' +
      '<p>' +
      t(
        'Die GitHub-Suche zählt heute noch vorhandene Stars nach ihrem Vergabedatum. Nur abgeschlossene UTC-Tage. Kein direkter Vergleich mit Bruttoereignissen im Archiv.',
        'Search uses timestamps of stars still present today. Completed UTC days only. This differs from gross archive events.',
      ) +
      '</p>' +
      '<div class="toolbar">' +
      control('snapshot', icon('export') + t('Datensatz sichern', 'Save dataset')) +
      control('loadGH', t('GitHub-JSON laden', 'Load GitHub JSON')) +
      '</div><input type="file" accept=".json" id="fileGH" hidden><div id="error" class="error" hidden></div>',
  );
}
function search(live = false, query = q) {
  show(
    live ? t('Auf GitHub suchen', 'Search GitHub') : t('Projekte finden', 'Find projects'),
    '<div class="seg">' +
      button('search', t('Im Radar', 'In radar'), t('Im Radar', 'In radar'), !live) +
      button('searchLive', 'GitHub', icon('github') + 'GitHub', live) +
      '</div>' +
      '<form id="queryform" class="queryline"><label class="field">' +
      icon('search') +
      '<input id="query" maxlength="80" autocomplete="off" aria-label="Query" placeholder="' +
      (live ? 'AI agents, MCP, Rust …' : 'Roo Code, UI-TARS …') +
      '" value="' +
      esc(query) +
      '"></label><button class="primary" type="submit">' +
      t('Suchen', 'Search') +
      '</button></form>' +
      (live
        ? '<p>' +
          t(
            'Auf GitHub nach neuen öffentlichen Projekten suchen. Bis zu zwölf Treffer mit 1 bis 300 aktuellen Stars, erstellt in den letzten 112 vollständigen UTC-Tagen. Sortierung nach Stars.',
            'Find newly public projects created in the last 112 complete UTC days with 1 to 300 current stars. Up to 12 results, ranked by stars.',
          ) +
          '</p><p class="small">' +
          t(
            'Dein Suchbegriff geht direkt an GitHub. Bis zu 37 öffentliche Anfragen. Keine X-Aufrufe. Bei einem Limit bleibt der bisherige Radar erhalten.',
            'The query goes directly to GitHub. Up to 37 public requests. No X calls. If rate limited, your existing radar stays intact.',
          ) +
          '</p>'
        : '<div id="suggest" class="list"></div>') +
      '<div role="status" class="small" id="status"></div><div class="error" id="error" hidden></div>' +
      (live
        ? '<div class="toolbar">' +
          control('ghscript', icon('export') + 'Radar-GitHub.py') +
          control('source', t('Datenquellen', 'Data sources')) +
          '</div>'
        : ''),
  );
  const el = $('query');
  el.focus();
  el.select();
  if (!live) {
    const suggest = () => {
      const res = all.filter((p) => matches(p, el.value)).sort((a, b) => b.volume - a.volume);
      $('suggest').innerHTML =
        res
          .slice(0, 6)
          .map(
            (p) => '<button class="src" data-act="project" data-id="' + p.id + '">' + who(p) + '</button>',
          )
          .join('') ||
        '<p>' +
          t('Keine Treffer im Datensatz. Wechsle zu GitHub.', 'No matches in this dataset. Try GitHub.') +
          '</p>';
      $('status').textContent =
        res.length +
        ' ' +
        t('Treffer · Enter filtert die ganze Karte', 'matches · Enter filters the whole map');
    };
    el.oninput = suggest;
    suggest();
  }
  $('queryform').onsubmit = async (e) => {
    e.preventDefault();
    let v = el.value.trim();
    if (live) {
      if (v) await newGH(v);
      return;
    }
    closeDialog();
    clean();
    tab = 'radar';
    q = v;
    render();
  };
}
function error(msg) {
  if ($('error')) {
    $('error').textContent = msg;
    $('error').hidden = false;
  }
}
async function newGH(query) {
  if (!/^[\p{L}\p{N} ._+#/-]{1,80}$/u.test(query)) {
    error(t('Verwende ein einfaches Stichwort.', 'Use a plain keyword.'));
    return;
  }
  $('partial')?.remove();
  let meta = [];
  const controller = new AbortController();
  abort = controller;
  const start = C.date(new Date().toISOString().slice(0, 10), -112),
    end = C.date(start, 111);
  const statusEl = $('status'),
    submit = $('queryform').querySelector('button');
  submit.disabled = true;
  $('error').hidden = true;
  const api = async (path, star = false) => {
    const res = await fetch('https://api.github.com/' + path, {
      headers: { Accept: star ? 'application/vnd.github.star+json' : 'application/vnd.github+json' },
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(18000)]),
    });
    if (!res.ok) throw new Error('GitHub HTTP ' + res.status);
    return res.json();
  };
  try {
    statusEl.textContent = t('Suche auf GitHub …', 'Searching GitHub …');
    const result = await api(
      'search/repositories?' +
        new URLSearchParams({
          q: query + ' created:' + start + '..' + end + ' archived:false fork:false stars:1..300',
          sort: 'stars',
          order: 'desc',
          per_page: 12,
        }),
    );
    meta = result.items;
    const rows = [];
    for (const [i, item] of result.items.entries()) {
      const id = item.full_name;
      if (!C.validName(id) || item.stargazers_count < 1 || item.stargazers_count > 300) continue;
      statusEl.textContent = i + 1 + ' / ' + result.items.length + ' · ' + id;
      let stars = [],
        gh = Array(112).fill(0);
      for (let page = 1; page <= Math.min(3, Math.ceil(item.stargazers_count / 100)); page++)
        stars.push(...(await api('repos/' + id + '/stargazers?per_page=100&page=' + page, true)));
      if (
        stars.length !== item.stargazers_count ||
        new Set(stars.map((s) => s.user?.id)).size !== stars.length
      )
        continue;
      for (const entry of stars) {
        const ix = Math.floor((Date.parse(entry.starred_at) - Date.parse(start)) / C.DAY);
        if (!Number.isFinite(ix)) throw Error('GitHub data');
        if (ix >= 0 && ix < 112) gh[ix]++;
      }
      if (C.sum(gh) > 0) rows.push({ id, gh });
    }
    if (!rows.length) {
      error(
        t(
          'Keine vollständigen Treffer. Versuche ein anderes Stichwort.',
          'No complete matches. Try another keyword.',
        ),
      );
      return;
    }
    const resultDS = C.validateDataset({ rows, kind: 'github', start, query });
    save('github', resultDS);
    dataset(resultDS);
  } catch (ex) {
    if (!controller.signal.aborted) {
      if (meta.length) {
        let part = document.createElement('div');
        part.id = 'partial';
        part.innerHTML =
          '<h3>' + t('Nur Gesamtzahlen verfügbar', 'Totals only') + '</h3>' + recentHTML(meta);
        statusEl.parentElement.appendChild(part);
      }
      const reason =
        ex.message === 'GitHub HTTP 401'
          ? t('GitHub hat den Zugriff abgelehnt.', 'GitHub did not authorize the request.')
          : t(
              'GitHub ist nicht erreichbar oder limitiert die Abfragen.',
              'GitHub unavailable or rate limited.',
            );
      error(
        (ex.message.startsWith('GitHub HTTP') ? ex.message + '. ' : '') +
          reason +
          ' ' +
          t(
            'Lade das lokale Python-Skript unten herunter und importiere das Ergebnis über Datenquellen. Bei Bedarf unterstützt das Skript --auth für einen lokalen GitHub-Token.',
            'Download the Python script below and import its result via Data sources. Optional --auth supports a local GitHub token.',
          ),
      );
    }
  } finally {
    submit.disabled = false;
    statusEl.textContent = '';
  }
}
function planProjects() {
  return filtered
    .slice()
    .sort((a, b) => b.volume - a.volume || a.id.localeCompare(b.id))
    .slice(0, 12)
    .map((p) => p.id);
}
function xDialog() {
  const ids = planProjects(),
    cnt = ids.length * 4;
  show(
    t('X mit GitHub vergleichen', 'Compare X with GitHub'),
    '<p>' +
      t(
        'Der Radar zählt öffentliche Posts mit Link zum Repository. Reposts sind ausgeschlossen. Fehlende Tage bleiben unbekannt. Es werden nur Projekte mit vollständigem Zeitraum angezeigt.',
        'The radar counts public posts linking to a repository, excluding reposts. Missing days remain unknown. Only projects with full coverage in the selected window appear.',
      ) +
      '</p>' +
      '<div class="box"><h3>' +
      t('Lokale CSV importieren', 'Import local CSV') +
      '</h3><p class="small"><code>repo,date,posts</code> · ' +
      date(0) +
      ' / ' +
      date(111) +
      ' · UTC</p><div class="toolbar" style="margin-top:14px">' +
      control('loadX', t('CSV auswählen', 'Select CSV'), true) +
      control('template', t('Vorlage', 'Template')) +
      '</div><input id="fileX" type="file" accept=".csv,text/csv" hidden><div class="error" id="error" hidden></div></div>' +
      (Object.keys(signals).length
        ? '<div class="toolbar">' +
          control('activateX', t('X-Daten anzeigen', 'View X data'), true) +
          control('deleteX', t('Import entfernen', 'Remove import')) +
          '</div>'
        : '') +
      '<div><h3>' +
      t('Noch keine CSV?', 'Need a CSV?') +
      '</h3><p>' +
      t(
        'Lade das Python-Skript für die bis zu zwölf nach Stars führenden Projekte deiner Auswahl herunter. Der Download ist gratis. Erst nach deiner Bestätigung im lokalen Terminal entstehen API-Kosten.',
        'Download the Python collector for up to 12 projects in your current selection by star volume. Downloading is free. Only the separately confirmed local run makes paid API requests.',
      ) +
      '</p></div>' +
      (ids.length
        ? '<div class="box"><h3>' +
          ids.length +
          t(' Projekte · ', ' projects · ') +
          cnt +
          t(' Anfragen', ' requests') +
          ' · ' +
          (cnt / 100).toFixed(2) +
          ' USD</h3><p class="small">' +
          t(
            'Schätzung mit 0,01 USD je Anfrage. Vorher Preis in der X-Konsole prüfen.',
            'Estimate at $0.01 per request. Verify in the X console first.',
          ) +
          ' ' +
          link('https://docs.x.com/x-api/getting-started/pricing', t('Tarife', 'Pricing')) +
          '</p><div style="margin-top:14px">' +
          control('script', icon('export') + 'Radar-X.py') +
          '</div></div>'
        : '') +
      '<p class="small">' +
      t(
        'Mit Python 3.10+ auf macOS oder Linux ausführen. Den App Bearer Token ausschliesslich dort eingeben. Die erzeugte CSV oben importieren. Die Zahlen bleiben in diesem Browser.',
        'Run in Python 3.10+ on macOS or Linux. Enter the app bearer token only there. Import the generated CSV above. The counts stay in this browser.',
      ) +
      '</p>',
  );
}
function filters() {
  show(
    t('Filter', 'Filters'),
    '<div><h3>' +
      t('Signal', 'Signal') +
      '</h3><div class="flex wrap">' +
      [-1, 0, 1, 2, 3]
        .map((i) =>
          button(
            'group',
            names()[i] || t('Alle', 'All'),
            i < 0 ? t('Alle', 'All') : pill({ group: i }),
            group === i,
            'data-v="' +
              i +
              '" style="padding:6px 9px;border-radius:8px;border:1px solid ' +
              (i === group ? '#55eaba' : '#303945') +
              '"',
          ),
        )
        .join('') +
      '</div></div><label class="line">' +
      t('Stars im Zeitraum, mindestens', 'Minimum stars in period') +
      '<input type="number" min="0" max="9999999" value="' +
      floor +
      '" id="floor"></label><div class="toolbar">' +
      control('apply', t('Übernehmen', 'Apply'), true) +
      control('clear', t('Zurücksetzen', 'Reset')) +
      '</div>',
  );
}
function chart(p, x = false) {
  const data = (x ? signals[p.id] : p.gh).slice(0, day + 1),
    max = Math.max(1, ...data.filter((v) => v !== null)),
    color = x ? '#b39aff' : '#54e6b4',
    step = 470 / (day + 1);
  return (
    '<div class="chartbox"><div class="line"><b style="color:' +
    color +
    '">' +
    (x ? 'X-Posts' : 'GitHub') +
    ' · ' +
    t('pro Tag', 'daily') +
    '</b><span>Max. ' +
    nd(max) +
    '</span></div><svg class="mini" viewBox="0 0 470 110">' +
    data
      .map((v, i) =>
        v === null
          ? ''
          : '<rect x="' +
            step * i +
            '" y="' +
            (107 - (v / max) * 100) +
            '" width="' +
            step * 0.78 +
            '" height="' +
            (v === 0 ? 0 : Math.max(1, (v / max) * 100)) +
            '" rx=".8" fill="' +
            color +
            '" opacity="' +
            (i > day - days ? 1 : 0.37) +
            '"><title>' +
            date(i) +
            ' · ' +
            v +
            '</title></rect>',
      )
      .join('') +
    '</svg><div class="line"><span>' +
    pretty(0) +
    '</span><span>' +
    pretty(day, true) +
    '</span></div></div>'
  );
}
function project(id) {
  const p = all.find((v) => v.id === id);
  if (!p) return;
  focusID = id;
  const stat = (label, value, cl = '') =>
    '<div><small>' + label + '</small><strong class="' + cl + '">' + value + '</strong></div>';
  show(
    t('Projektanalyse', 'Project details'),
    '<div class="line">' +
      who(p) +
      pill(p) +
      '</div><p class="small">' +
      pretty(day + 1 - days, true) +
      ' / ' +
      pretty(day, true) +
      ' · UTC · ' +
      esc(p.tags.map((k) => topicLabels()[k]).join(', ')) +
      '</p>' +
      '<div class="metric">' +
      stat('GitHub ★', nd(p.volume)) +
      stat(t('Wachstum', 'Growth'), pct(p), colorRate(p)) +
      stat('X-Posts', p.posts === null ? 'N/A' : nd(p.posts)) +
      '</div>' +
      '<p>' +
      t('Vorperiode', 'Previous window') +
      ' · ' +
      nd(p.prev) +
      ' ' +
      t('Stars in ', 'stars in ') +
      p.count +
      t(' Tagen. Tagesdurchschnitt ', ' days. Daily averages ') +
      (p.prev / p.count).toFixed(1) +
      ' / ' +
      (p.volume / days).toFixed(1) +
      '.</p>' +
      chart(p) +
      (p.posts === null
        ? '<p class="small">' +
          t('Keine vollständigen X-Daten für diesen Zeitraum.', 'No complete X data for this window.') +
          '</p>'
        : chart(p, true)) +
      '<div class="toolbar">' +
      control(
        'detailSave',
        icon('mark', 17, saved.has(id)) + (saved.has(id) ? t('Gemerkt', 'Saved') : t('Merken', 'Save')),
      ) +
      control('card', icon('share') + 'PNG') +
      '<a class="control" target="_blank" rel="noopener noreferrer" href="https://github.com/' +
      id +
      '">' +
      icon('github') +
      'GitHub</a></div>',
  );
}
function exportCard() {
  const p = all.find((x) => x.id === focusID);
  if (!p) return;
  const c = document.createElement('canvas');
  c.width = 1400;
  c.height = 800;
  const g = c.getContext('2d');
  const text = (msg, x, y, size, color = '#f3f6fa', font = 'Inter', max = 1230) => {
    g.fillStyle = color;
    g.font = (font === 'DM' ? '' : '700 ') + size + 'px ' + font;
    g.fillText(msg, x, y, max);
  };
  g.fillStyle = '#0d121a';
  g.fillRect(0, 0, 1400, 800);
  text('Wealthior Radar', 70, 87, 39, '#55eaba', 'Grotesk');
  text(date(day - days + 1) + ' / ' + date(day) + ' UTC', 858, 85, 26, '#b2bccb', 'DM');
  text(p.id, 65, 224, 83, '#fafafd', 'Grotesk');
  text(nd(p.volume) + ' Stars', 70, 326, 51);
  text(pct(p), 578, 326, 51, p.rate !== null && p.rate < 0 ? '#fc8a7f' : '#55eaba');
  text('X: ' + (p.posts === null ? 'N/A' : nd(p.posts)), 990, 326, 46);
  const step = 1250 / days,
    max = Math.max(...p.recent, 1);
  p.recent.forEach((v, i) => {
    g.fillStyle = '#55eaba';
    g.fillRect(70 + i * step, 660 - (v / max) * 245, step * 0.82, (v / max) * 245);
  });
  text(
    t('Tägliche Stars', 'Daily stars') +
      '    /    ' +
      (ds === ARCHIVE ? 'GH Archive · WatchEvents' : 'GitHub · retained stars'),
    70,
    738,
    25,
    '#a6b4c7',
    'DM',
  );
  c.toBlob((b) => download(b, 'Radar-' + p.name + '.png'));
}
