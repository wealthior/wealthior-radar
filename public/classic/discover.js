'use strict';
(() => {
  const root = $('discovery'),
    D = Discovery;
  const topics = [
    ['', 'all', () => t('Alle Themen', 'All topics')],
    ['ai-agents', 'agents', () => 'AI Agents'],
    ['llm', 'models', () => 'LLMs'],
    ['developer-tools', 'tools', () => 'Dev Tools'],
    ['react', 'web', () => 'React'],
    ['self-hosted', 'infra', () => 'Self-hosted'],
    ['automation', 'trend', () => t('Automation', 'Automation')],
  ];
  const curated = {
    'walidboulanouar/freefall':
      'Ein Sprachassistent für macOS, der den Bildschirm liest und Klicks per Sprachbefehl ausführt.',
    'wrong-nebula/sculta':
      'Eine 3D-Engine in Rust, mit der KI-Agenten Modelle über die Kommandozeile oder per MCP erstellen.',
    'microsoft/TokenEconomizer':
      'Ein Werkzeug zur Kostenkontrolle für Coding-Agenten, das frühere Aufgaben auswertet.',
    'vercel-labs/ui':
      'Eine Bibliothek, mit der Agenten Benutzeroberflächen erstellen und bedienen können.',
    'ersinkoc/phonebox':
      'Verwandelt ein Android-Gerät in eine Steuerzentrale für Windows, Linux und macOS.',
    'LewisOrton/tailremote': 'Fernzugriff auf den Desktop über das lokale Netzwerk oder Tailscale.',
    'microsoft/FreeHand':
      'Ein schlankes Framework für Agenten, das mit einer einzigen Bash-Schnittstelle auskommt.',
  };
  Object.assign(ico, {
    duo: '<path d="M3 5h7v14H3zM14 5h7v14h-7z"/>',
    outlink: '<path d="M5 19 19 5M5 5h14v14"/>',
    fork: '<circle cx="6" cy="5" r="2.3"/><circle cx="18" cy="5" r="2.3"/><circle cx="12" cy="19" r="2.3"/><path d="M6 8v2q0 2 2 2h8q2 0 2-2V8M12 12v4"/>',
    arrow: '<path d="M3 12h18m-6-6 6 6-6 6"/>',
  });
  const custom = loadKey('savedRepos', {});
  let fresh = true,
    watch = false,
    source = CURRENT,
    xMode = false,
    tag = '',
    lang = '',
    zone = -1,
    query = '',
    selected = '',
    sortKey = 'pace',
    asc = false,
    pg = 0;
  let sample,
    visible = [],
    pool = [],
    picked,
    peer,
    expanded = false,
    ranked = false,
    compared,
    shared;

  const xKey = () => 'counts7:' + source.asOf;
  const xStats = () => loadKey(xKey(), {});
  const fmt = (n, d = 1) =>
    n.toLocaleString(english ? 'en-US' : 'de-CH', { maximumFractionDigits: d, minimumFractionDigits: d });
  const dayLabel = (day) =>
    new Date(day + 'T00:00Z').toLocaleDateString(english ? 'en-GB' : 'de-CH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
  const axis = () =>
    xMode ? t('X-Posts in 7 Tagen', 'X posts in 7 days') : t('Forks je 100 Stars', 'Forks per 100 stars');
  const pace = () => t('Stars pro Tag', 'Stars per day');
  const groups = () => [
    xMode ? t('Viel auf X', 'High on X') : t('Viele Forks', 'Fork-heavy'),
    t('Beides hoch', 'High on both'),
    t('Beides tief', 'Low on both'),
    t('Hohes Tempo', 'Fast starters'),
  ];
  const btn = (doit, body, cls = '', v = '', title = '', attr = '') =>
    `<button type="button" class="${cls}" data-do="${doit}" data-v="${esc(v)}" ${title ? 'title="' + esc(title) + '" aria-label="' + esc(title) + '"' : ''} ${attr}>${body}</button>`;
  const act = (key, ic, txt, cls = 'control', v = '', flag = false) =>
    btn(key, icon(ic, 17, flag) + txt, cls, v);
  const small = (key, ic, title, v = '', flag = false) =>
    btn(key, icon(ic, 17, flag), 'icon' + (flag ? ' sel' : ''), v, title);
  const mark = (p) =>
    small(
      'mark',
      'mark',
      saved.has(p.id) ? t('Entfernen', 'Remove') : t('Merken', 'Save'),
      p.id,
      saved.has(p.id),
    );
  const github = (p) =>
    `<a class="light openrepo" rel="noreferrer noopener" target="_blank" href="https://github.com/${esc(p.id)}">${icon('github')}GitHub${icon('outlink', 13)}</a>`;
  const dot = (i) => `<i class="speck" style="--c:${colors[i]}"></i>`;
  const desc = (p) =>
    esc(
      ((!english && curated[p.id]) || p.desc || p.terms.join(', ') || p.id)
        .replace(/[\u202a-\u202e\u2066-\u2069]/g, '')
        .replace(/[–—]+/g, ', '),
    );
  const label = (p) =>
    `<span class="label" style="color:${colors[p.group]}">${dot(p.group)}${groups()[p.group]}</span>`;
  const noRows = () =>
    `<div class="nothing"><h2>${watch && !saved.size ? t('Noch keine Projekte gemerkt', 'No projects saved') : t('Kein Treffer', 'No matching projects')}</h2><p>${watch && !saved.size ? t('Über das Lesezeichen speicherst du Projekte in diesem Browser.', 'Use the bookmark to save projects in this browser.') : t('Wähle einen anderen Filter oder suche direkt auf GitHub.', 'Change filters or search GitHub directly.')}</p>${act('reset', 'radar', t('Alle Projekte', 'All projects'))}${act('search', 'search', t('Suchen', 'Search'))}</div>`;
  function score() {
    const rows = watch
      ? [...saved]
          .map((id) => custom[id] || CURRENT.rows.find((p) => p.id === id))
          .filter((p) => p && C.validName(p.id))
      : source.rows;
    if (watch) {
      // Saved results may be from different captures. Keep their actual denominators.
      const savedRows = rows
        .map((p) => D.score({ asOf: p.asOf || CURRENT.asOf, rows: [p] }).rows[0])
        .filter(Boolean);
      sample = { ...D.score(CURRENT), rows: savedRows };
      for (const p of sample.rows)
        p.group = (p.ratio >= sample.my ? 0 : 2) + (p.pace >= sample.mx ? 1 : 0);
    } else sample = D.score(source, xMode ? xStats() : null);
    const key = query.trim().toLowerCase();
    pool = sample.rows.filter(
      (p) =>
        (!tag || p.tags.includes(tag)) &&
        (!lang || p.lang === lang) &&
        (!key || [p.id, p.lang, p.desc, ...p.terms, ...p.tags].join(' ').toLowerCase().includes(key)),
    );
    visible = pool
      .filter((p) => zone < 0 || p.group === zone)
      .sort((a, b) => (asc ? 1 : -1) * (a[sortKey] - b[sortKey]) || a.id.localeCompare(b.id));
    if (pg * 10 >= visible.length) pg = 0;
    picked = visible.find((p) => p.id === selected) || visible[0];
    selected = picked?.id || '';
    peer = picked && D.match(visible, picked);
  }
  function badge() {
    return btn(
      'about',
      icon('github', 15) + (watch ? t('Lokal gespeichert', 'Saved locally') : dayLabel(source.asOf)),
      'badge',
    );
  }
  function top() {
    document.documentElement.lang = english ? 'en' : 'de';
    $('nav').innerHTML = [
      ['reset', 'radar', t('Entdecken', 'Explore'), !watch],
      ['archive', 'date', t('Zeitreise', 'Replay'), false],
      ['saved', 'mark', t('Merkliste', 'Saved'), watch],
      ['about', 'db', t('Datenquellen', 'Sources'), false],
    ]
      .map(([k, i, n, on]) =>
        btn(
          k,
          icon(i) + '<span>' + n + '</span>',
          on ? 'active' : '',
          '',
          n,
          'aria-pressed="' + on + '"',
        ),
      )
      .join('');
    $('quick').innerHTML = icon('search', 18) + t('Projekt suchen', 'Search projects') + '<kbd>⌘ K</kbd>';
    $('quick').ariaLabel = t('Projekt suchen', 'Search projects');
    $('lang').textContent = english ? 'DE' : 'EN';
    $('lang').title = english ? 'Deutsch' : 'English';
    ib('help', 'help', t('So funktioniert der Radar', 'How the radar works'), 20);
  }
  function renderFresh() {
    score();
    top();
    root.innerHTML = `<div class="freshLead"><div><div class="headline"><h1>${watch ? t('Merkliste', 'Watchlist') : source.query ? esc(source.query) : t('Projekt-Radar', 'Project radar')}</h1>${badge()}</div>
   <p>${watch ? t('Prüfe direkt bei GitHub, wie sich Stars und Forks seit dem gespeicherten Stand verändert haben.', 'Check GitHub for changes in stars and forks since the saved baseline.') : xMode ? t('Welche Projekte bekommen Stars und werden auf X verlinkt?', 'Which projects earn stars and get linked on X?') : t('Welche neuen GitHub-Projekte sammeln schnell Stars und werden oft geforkt?', 'Which new GitHub projects earn stars quickly and get forked often?')}</p></div>
   <div class="freshActions">${!watch ? '<div class="seg">' + act('gh', 'github', 'GitHub', xMode ? '' : 'active') + act('x', 'x', xMode ? t('7 Tage', '7 days') : '+ GitHub', xMode ? 'active' : '') + '</div>' : ''}
   ${act('search', 'search', t('GitHub durchsuchen', 'Search GitHub'), 'primary')}</div></div>
   <div class="topline"><div class="topics">${source.query && !watch ? act('reset', 'close', t('Zurück zur Auswahl', 'Back to sample')) : topics.map(([id, ic, n]) => btn('topic', icon(ic, 16) + n(), tag === id ? 'active' : '', id, '', 'aria-pressed="' + (id === tag) + '"')).join('')}</div>
   <label class="freshLang">${icon('sliders', 16)}<select id="language" aria-label="${t('Programmiersprache', 'Programming language')}"><option value="">${t('Alle Sprachen', 'All languages')}</option>${[
     ...new Set(sample.rows.map((p) => p.lang).filter(Boolean)),
   ]
     .sort()
     .map((l) => '<option ' + (l === lang ? 'selected' : '') + '>' + esc(l) + '</option>')
     .join('')}</select></label></div>
   ${query ? '<div class="notice">' + t('Suche nach ', 'Searching for ') + esc(query) + ' ' + btn('unquery', icon('close', 15) + t('Zurücksetzen', 'Clear')) + '</div>' : ''}
   ${xMode ? '<div class="notice">' + sample.rows.length + ' / ' + source.rows.length + t(' Projekte mit vollständigen X-Daten', ' projects with complete X data') + ' · ' + C.date(source.asOf, -7) + ' / ' + C.date(source.asOf, -1) + ' UTC ' + btn('x', t('Import verwalten', 'Manage imports')) + '</div>' : ''}
   <div class="grid freshGrid"><section class="panel exploreMap" id="exploreMap"><div class="panelHead"><h2>${ranked ? t('Rangvergleich', 'Rank view') : t('Signalkarte', 'Signal map')}</h2><span class="tally">${visible.length}</span>${small('about', 'info', t('Achsen und Farben', 'Axes and colours'))}<span class="rSpacer"></span>${ranked ? '' : '<span class="keySize">' + icon('star', 14) + t('Grösse nach Stars', 'Size by stars') + '</span>'}${act('ranks', ranked ? 'radar' : 'trend', ranked ? t('Karte', 'Map') : t('Ränge', 'Ranks'), 'control viewToggle')}${small('expand', expanded ? 'close' : 'full', expanded ? t('Verkleinern', 'Shrink') : t('Vergrössern', 'Enlarge'))}</div>
   <div id="scatter" class="scatter"></div><div id="zones">${groups()
     .map((s, i) =>
       btn(
         'zone',
         dot(i) + s + ' <b>' + pool.filter((p) => p.group === i).length + '</b>',
         zone === i ? 'active' : '',
         i,
         '',
         'aria-pressed="' + (zone === i) + '"',
       ),
     )
     .join('')}</div></section>
   <aside class="panel inspector" id="inspector"></aside></div>
   <section class="panel freshDir" id="freshDir"></section>
   <footer><span>Wealthior Labs · GitHub${xMode ? ' + X' : ''} · ${watch ? t('Merkliste', 'Watchlist') : dayLabel(source.asOf)}</span>${btn('about', t('Daten und Methode', 'Data and methods'))}</footer>`;
    if (expanded) $('exploreMap').classList.add('focusMap');
    inspect();
    tableView();
    observer.disconnect();
    observer.observe($('scatter'));
    draw();
  }
  function inspect() {
    let p = picked;
    if (!p) {
      $('inspector').innerHTML =
        '<div class="nothing">' +
        icon('radar', 44) +
        '<h2>' +
        t('Projekte entdecken', 'Explore projects') +
        '</h2><p>' +
        t(
          'Die Zeitreise zeigt historische Verläufe für 100 Projekte von Januar bis Mai 2025.',
          'Replay shows the history of 100 projects from January to May 2025.',
        ) +
        '</p>' +
        act('archive', 'date', t('Zeitreise', 'Replay')) +
        '</div>';
      return;
    }
    const date = p.asOf || source.asOf;
    $('inspector').innerHTML =
      `<div class="insTop">${label(p)}<span class="rSpacer"></span>${mark(p)}${small('share', 'share', t('Grafik erstellen', 'Create graphic'))}</div>
   <div class="projName"><h2 title="${esc(p.id)}">${esc(p.name)}</h2><span>${esc(p.id.split('/')[0])}${p.lang ? ' · ' + esc(p.lang) : ''}</span></div>
   <p class="explain" dir="auto" title="${desc(p)}">${desc(p)}</p>
   <div class="totals"><span>${icon('star', 15)} ${nd(p.stars)} Stars</span><span>${icon('fork', 15)} ${nd(p.forks)} Forks</span><span>${icon('date', 15)} ${p.days} ${t('Tage', 'days')}</span></div>
   <div class="stats">${[
     [pace(), p.pace, sample.mx],
     [axis(), p.value, sample.my],
   ]
     .map(
       ([s, v, m], i) =>
         `<div><span>${s}</span><strong>${fmt(v, i && xMode ? 0 : 1)}</strong><small>${m > 0 ? fmt(v / m, 2) + '× ' + t('Median', 'median') : t('Median 0', 'Median 0')}</small></div>`,
     )
     .join('')}</div>
   ${watch ? trackRow(p, date) : ''}
   <div class="pair">${peer ? btn('compare', '<span class="peerTxt"><small>' + nd(Math.abs(peer.stars - p.stars)) + t(' Stars Unterschied', ' stars apart') + '</small><b>' + esc(peer.name) + '</b></span><span class="peerRate">' + fmt(peer.pace, 1) + ' ' + t('Stars/Tag', 'stars/day') + '</span>' + icon('arrow', 17), 'peer', peer.id) : ''}</div>
   <div class="insButtons">${github(p)}${act('compare', 'duo', t('Vergleichen', 'Compare'), 'primary', peer?.id || '')}</div>`;
  }

  // Map both axes with log(1+v), preserving zero, using bounds from the unfiltered sample.
  const observer = new ResizeObserver(draw);

  function ranks(el, w, h) {
    const { left, right, overlap } = D.ranks(visible, xMode ? 'posts' : 'stars');
    const mobile = w < 590,
      n = left.length;
    const offset = mobile ? 10 : 24,
      span = mobile ? 0.36 : 0.345;
    const row = (h - 78) / n,
      top = 40;
    const a = w * span,
      b = w - a;
    const y = (i) => top + row * (i + 0.5);
    let lines = '',
      items = '';
    for (const [i, p] of left.entries()) {
      const j = right.findIndex((other) => other.id === p.id);
      if (j < 0) continue;
      const on = selected === p.id,
        color = colors[p.group];
      lines += `<g stroke="${color}" stroke-width="${on ? 3 : 1.7}" fill="${color}" opacity="${on ? 1 : 0.65}"><path d="M ${a} ${y(i)} C ${w * 0.46} ${y(i)} ${w * 0.54} ${y(j)} ${b} ${y(j)}" fill="none"/><circle cx="${a}" cy="${y(i)}" r="3"/><circle cx="${b}" cy="${y(j)}" r="3"/></g>`;
    }
    for (const [isLeft, projects] of [
      [true, left],
      [false, right],
    ]) {
      projects.forEach((p, i) => {
        const on = p.id === selected,
          other = isLeft ? right : left;
        const missing = !other.some((k) => k.id === p.id);
        const stat = isLeft ? nd(xMode ? p.posts : p.stars) : fmt(p.pace);
        const title = p.id + ' · ' + stat;
        items += btn(
          'point',
          `<i>${i + 1}</i><span>${esc(p.name)}</span><b>${stat}</b>`,
          'rankBtn ' + (isLeft ? 'leftRank' : 'rightRank') + (on ? ' on' : ''),
          p.id,
          title,
          `style="top:${y(i)}px;width:${a - offset - 6}px;height:${Math.min(row - 1, 42)}px;${isLeft ? 'left' : 'right'}:${offset}px;--col:${colors[p.group]}" aria-pressed="${on}"`,
        );
        if (missing)
          items += `<small class="rankFlag" style="top:${y(i)}px;${isLeft ? 'left' : 'right'}:${a}px">${isLeft ? '·' : t('NEU', 'NEW')}</small>`;
      });
    }
    el.innerHTML = `<div class="rankHead"><b>${xMode ? t('X-Posts in 7 Tagen', 'X posts in 7 days') : t('Stars gesamt', 'Total stars')}</b><b>${pace()}</b></div><svg width="${w}" height="${h}" aria-hidden="true">${lines}</svg>${items}<div class="rankCaption">${overlap} / ${n} ${t('Projekte stehen in beiden Listen.', 'projects appear in both lists.')}</div>`;
  }

  function draw() {
    const el = $('scatter');
    if (!fresh || !el?.clientWidth) return;
    const w = el.clientWidth,
      h = el.clientHeight,
      mobile = w < 570;
    if (!visible.length) {
      el.innerHTML = noRows();
      return;
    }
    if (ranked) return ranks(el, w, h);
    const l = mobile ? 48 : 67,
      r = w - (mobile ? 17 : 30),
      u = 24,
      b = h - 52;
    const bounds = watch ? [...sample.rows, ...D.score(CURRENT).rows] : sample.rows;
    const scale = (key, start, end, median) => {
      const vals = bounds.map((p) => Math.log1p(p[key])),
        min = Math.min(...vals, Math.log1p(median)),
        max = Math.max(...vals, Math.log1p(median));
      const pad = Math.max(0.15, (max - min) * 0.073),
        low = Math.max(0, min - pad),
        high = max + pad;
      const pos = (n) => start + ((end - start) * (Math.log1p(n) - low)) / (high - low);
      const ticks = [median];
      for (const n of [
        0, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 500000,
      ]) {
        if (
          Math.log1p(n) >= low &&
          Math.log1p(n) <= high &&
          ticks.every((v) => Math.abs(pos(n) - pos(v)) > (key === 'pace' ? (mobile ? 47 : 68) : 40))
        )
          ticks.push(n);
      }
      return { pos, ticks };
    };
    const sx = scale('pace', l + 7, r - 8, sample.mx),
      sy = scale('value', b - 8, u + 8, sample.my);
    const cx = sx.pos(sample.mx),
      cy = sy.pos(sample.my);
    const dots = visible.map((p) => ({
      p,
      x: sx.pos(p.pace),
      y: sy.pos(p.value),
      rad:
        (mobile ? 2.25 : 3) +
        Math.sqrt(p.stars / Math.max(...bounds.map((p) => p.stars))) * (mobile ? 7 : 10),
      on: p.id === selected,
    }));
    dots.sort((a, b) => b.rad - a.rad || a.p.id.localeCompare(b.p.id));
    const id = dots.find((v) => v.on);
    let back = `<defs><clipPath id="bound"><rect x="${l}" y="${u}" width="${r - l}" height="${b - u}" rx="5"/></clipPath></defs><g clip-path="url(#bound)">`;
    for (const [i, x, y, ww, hh] of [
      [0, l, u, cx - l, cy - u],
      [1, cx, u, r - cx, cy - u],
      [2, l, cy, cx - l, b - cy],
      [3, cx, cy, r - cx, b - cy],
    ]) {
      back += `<rect x="${x}" y="${y}" width="${ww}" height="${hh}" fill="${colors[i]}" opacity="${zone === i ? '.095' : '.035'}"/>`;
    }
    const ring = Math.max(39, Math.min((r - l) / 8.5, (b - u) / 4.4));
    for (let j = 1; j <= 12; j++)
      back += `<circle cx="${cx}" cy="${cy}" r="${j * ring}" stroke="#96bacc" stroke-opacity=".122" fill="none" ${j % 2 ? 'stroke-dasharray="2 4"' : ''}/>`;
    for (let a = 0; a < 360; a += 45)
      back += `<path transform="translate(${cx} ${cy}) rotate(${a})" d="M0 0h${w + h}" stroke="#b2d3e2" opacity=".065"/>`;
    back += '</g>';
    for (const mode of ['x', 'y']) {
      const x = mode === 'x',
        axis = x ? sx : sy;
      axis.ticks.forEach((value, i) => {
        const pt = axis.pos(value),
          num = i ? (value >= 1000 ? value / 1000 + 'k' : value) : fmt(value, 1);
        back += `<path d="${x ? 'M' + pt + ' ' + u + 'V' + b : 'M' + l + ' ' + pt + 'H' + r}" stroke="${i ? '#b7c5d5' : '#cee7f3'}" opacity="${i ? 0.085 : 0.47}" ${i ? '' : 'stroke-dasharray="4 5"'}/><text x="${x ? pt : l - 8}" y="${x ? b + 19 : pt + 4}" text-anchor="${x ? 'middle' : 'end'}" fill="${i ? '#93a2b4' : '#eef4f9'}">${num}</text>`;
      });
    }
    const axes = `<text x="${(l + r) / 2}" y="${h - 8}" text-anchor="middle" class="aTitle">${pace()} ${t('seit Start', 'since creation')} →</text><text transform="translate(${mobile ? 11 : 17},${(u + b) / 2}) rotate(-90)" text-anchor="middle" class="aTitle">${axis()} →</text>`;
    let labels = '',
      nodes = '',
      reserved = [],
      placed = 0;
    const order = [id, ...dots.filter((d) => !d.on)];
    for (const v of order) {
      const { p, x, y, rad, on } = v,
        col = colors[p.group];
      const n = p.name.length > 17 ? p.name.slice(0, 15) + '…' : p.name;
      const ww = n.length * (mobile ? 6.2 : 7.0) + 15,
        hh = mobile ? 20 : 23;
      const loc = [
        [x + rad + 7, y - hh / 2],
        [x - rad - ww - 7, y - hh / 2],
        [x - ww / 2, y - rad - hh - 8],
        [x - ww / 2, y + rad + 7],
        [x - ww + 5, y - rad - hh - 8],
        [x - ww + 5, y + rad + 8],
      ];
      const pt = loc.find(
        ([a, c]) =>
          a > l &&
          a + ww < r &&
          c >= u - 9 &&
          c + hh < b &&
          !reserved.some(
            ([left, top, width]) =>
              a < left + width + 6 && a + ww + 6 > left && c < top + hh + 5 && c + hh + 5 > top,
          ) &&
          !dots.some(
            (d) =>
              d !== v &&
              d.x + d.rad > a - 2 &&
              d.x - d.rad < a + ww + 2 &&
              d.y + d.rad > c - 2 &&
              d.y - d.rad < c + hh + 2,
          ),
      );
      if (placed < (mobile ? 4 : 9) && (pt || on)) {
        const [a, c] = pt || [C.clamp(x - ww / 2, l, r - ww), y < cy ? y + rad + 7 : y - rad - hh - 7];
        reserved.push([a, c, ww]);
        placed++;
        labels += `<g data-do="point" data-v="${esc(p.id)}"><rect x="${a}" y="${c}" width="${ww}" height="${hh}" rx="5" fill="${on ? col : '#101620'}" fill-opacity="${on ? 1 : 0.92}" stroke="${on ? col : '#323c49'}"/><text text-anchor="middle" x="${a + ww / 2}" y="${c + hh / 2 + 3.8}" fill="${on ? '#09121b' : '#d9e2ed'}">${esc(n)}</text></g>`;
      }
      nodes += `<button class="point ${on ? 'chosen' : ''}" data-do="point" data-v="${esc(p.id)}" style="left:${x}px;top:${y}px;--size:${rad * 2}px;--col:${col}" aria-pressed="${on}" aria-label="${esc(p.id)} · ${fmt(p.pace)} ${pace()} · ${fmt(p.value)} ${axis()}"></button>`;
    }
    el.innerHTML = `<svg width="${w}" height="${h}" aria-hidden="true">${back}${axes}</svg>${nodes}<svg width="${w}" height="${h}" class="dotText" aria-hidden="true">${labels}</svg>`;
  }
  function tipFor(target) {
    const p = visible.find((p) => p.id === target.dataset.v);
    if (!p) return;
    let f = $('float'),
      b = target.getBoundingClientRect();
    f.innerHTML = `<b>${esc(p.id)}</b><div class="line">${pace()}<strong>${fmt(p.pace)}</strong></div><div class="line">${axis()}<strong>${fmt(p.value, xMode ? 0 : 1)}</strong></div>`;
    f.hidden = false;
    f.style.left = C.clamp(b.left - 110, 8, innerWidth - 255) + 'px';
    f.style.top = (b.top > 135 ? b.top - f.offsetHeight - 7 : b.bottom + 7) + 'px';
  }
  root.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'mouse' && e.target.matches('.point')) tipFor(e.target);
  });
  root.addEventListener('pointerout', (e) => {
    if (e.target.matches('.point')) noTip();
  });
  root.addEventListener('focusin', (e) => {
    if (e.target.matches('.point:focus-visible')) tipFor(e.target);
  });
  root.addEventListener('focusout', noTip);
  function tableView() {
    const head = (k, n) =>
      '<th aria-sort="' +
      (k === sortKey ? (asc ? 'ascending' : 'descending') : 'none') +
      '">' +
      btn('sort', n + icon(k === sortKey && asc ? 'up' : 'down', 13), k === sortKey ? 'active' : '', k) +
      '</th>';
    $('freshDir').innerHTML =
      `<div class="panelHead"><h2>${t('Projekte', 'Projects')}</h2><span class="tally">${visible.length}</span><span class="rSpacer"></span>${act('local', 'search', t('Filtern', 'Filter'))}${act('csv', 'export', 'CSV', 'control', '', false)}</div>
   <div class="tablewrap"><table><thead><tr><th>#</th><th>${t('Projekt', 'Project')}</th><th>${t('Sprache', 'Language')}</th>${head('stars', 'Stars')}${head('pace', pace())}${head('forks', 'Forks')}${head('value', axis())}${head('days', t('Tage', 'Days'))}<th>${t('Signal', 'Signal')}</th><th></th></tr></thead>
   <tbody>${visible
     .slice(pg * 10, pg * 10 + 10)
     .map(
       (p, i) =>
         `<tr class="${p.id === selected ? 'on' : ''}" data-do="row" data-v="${esc(p.id)}"><td>${pg * 10 + i + 1}</td><td>${btn('row', '<b>' + esc(p.name) + '</b><span>' + esc(p.id.split('/')[0]) + '</span>', 'tblName', p.id)}</td><td>${esc(p.lang || '·')}</td><td>${nd(p.stars)}</td><td>${fmt(p.pace)}</td><td>${nd(p.forks)}</td><td>${fmt(p.value, xMode ? 0 : 2)}</td><td>${p.days}</td><td>${label(p)}</td><td>${mark(p)}${p.id === selected ? small('share', 'share', t('Grafik', 'Graphic')) : small('compare', 'duo', t('Mit Auswahl vergleichen', 'Compare to selected project'), p.id)}</td></tr>`,
     )
     .join('')}</tbody></table></div>
   <div class="paging">${visible.length ? pg * 10 + 1 : 0} … ${Math.min(pg * 10 + 10, visible.length)} / ${visible.length} ${btn('page', '‹', 'icon', -1, t('Zurück', 'Prev'), pg ? '' : 'disabled')}${btn('page', '›', 'icon', 1, t('Weiter', 'Next'), (pg + 1) * 10 >= visible.length ? 'disabled' : '')}</div>`;
  }
  function csv() {
    const safe = (v) =>
      '"' +
      String(v)
        .replace(/^[+=@-]/, "'$&")
        .replaceAll('"', '""') +
      '"';
    const data = visible.map((p) =>
      [
        p.id,
        p.asOf || source.asOf,
        p.created,
        p.days,
        p.lang,
        p.stars,
        p.forks,
        p.pace.toFixed(4),
        p.ratio.toFixed(4),
        p.posts ?? '',
        groups()[p.group],
      ]
        .map(safe)
        .join(','),
    );
    download(
      [
        'repo,as_of_utc,created_utc,age_days,language,stars,forks,stars_per_day,forks_per_100_stars,x_url_posts_previous_7d,group',
        ...data,
      ].join('\r\n'),
      'Wealthior-Radar-' + source.asOf + '.csv',
      'text/csv;charset=utf-8',
    );
  }

  function compare(id) {
    const a = picked,
      options = [...sample.rows];
    if ((watch || (source === CURRENT && !xMode)) && options.length < 2)
      options.push(...D.score(CURRENT).rows.filter((p) => p.id !== a.id));
    const b = options.find((p) => p.id === id && id !== a.id) || D.match(options, a);
    if (!b) {
      toast(t('Für den Vergleich braucht es zwei Projekte.', 'Two projects are required.'));
      return;
    }
    compared = b;
    const stats = [
      ['Stars', 'stars', 0],
      [t('Alter in Tagen', 'Age in days'), 'days', 0],
      [pace(), 'pace', 1],
      ['Forks', 'forks', 0],
      [t('Forks je 100 Stars', 'Forks per 100 stars'), 'ratio', 2],
    ];
    if (xMode) stats.push([axis(), 'value', 0]);
    const [fast, slow] = a.pace > b.pace ? [a, b] : [b, a];
    const headline =
      esc(fast.name) +
      t(' hat seit dem Start im Schnitt ', ' averages ') +
      fmt(fast.pace / slow.pace, 2) +
      t(' Mal so viele Stars pro Tag wie ', '× as many stars per day as ') +
      esc(slow.name) +
      '.';
    show(
      t('Direkter Vergleich', 'Side by side'),
      `<div class="versus"><div>${dot(1)}<b>${esc(a.name)}</b><small>${esc(a.id.split('/')[0])}</small></div><div>${dot(0)}<select id="peer" aria-label="${t('Zweites Projekt', 'Second project')}">${options
        .filter((p) => p.id !== a.id)
        .sort((x, y) => x.name.localeCompare(y.name))
        .map(
          (p) =>
            '<option value="' +
            esc(p.id) +
            '" ' +
            (p.id === b.id ? 'selected' : '') +
            '>' +
            esc(p.name) +
            '</option>',
        )
        .join('')}</select><small>${esc(b.id.split('/')[0])}</small></div></div>
   <div class="compRows">${stats.map(([n, k, d]) => `<div><b>${fmt(a[k], d)}</b><span>${n}</span><b>${fmt(b[k], d)}</b><i style="--w:${(100 * a[k]) / Math.max(1, a[k], b[k])}%"></i><i style="--w:${(100 * b[k]) / Math.max(1, a[k], b[k])}%"></i></div>`).join('')}</div>
   <p class="finding">${headline}</p>
   <p class="small">${dayLabel(a.asOf || source.asOf)}${(a.asOf || source.asOf) !== (b.asOf || source.asOf) ? ' / ' + dayLabel(b.asOf || source.asOf) : ''} · ${t('Bestand geteilt durch Kalendertage seit Erstellung. Das aktuelle Wachstum kann abweichen.', 'Totals divided by calendar days since creation. Recent growth may differ.')}</p>
   <div class="freshActions">${act('switch', 'radar', t('Zweites öffnen', 'Open second'), 'light', b.id)}${act('sharePair', 'share', t('Grafik und Text', 'Graphic and copy'), 'primary')}</div>`,
    );
  }
  function storyText(a, b) {
    const title = (p) =>
      p.name +
      ' · ' +
      nd(p.stars) +
      ' Stars / ' +
      p.days +
      t(' Tage', ' days') +
      ' = ' +
      fmt(p.pace, 1) +
      t(' Stars pro Tag', ' stars per day') +
      (xMode ? ' · ' + nd(p.posts) + t(' X-Posts mit Link in 7 Tagen', ' X link posts in 7 days') : '');
    return (
      (b
        ? nd(Math.abs(a.stars - b.stars)) +
          t(' Stars Unterschied. ', ' stars apart. ') +
          fmt(Math.max(a.pace, b.pace) / Math.min(a.pace, b.pace), 2) +
          t('× so viele Stars pro Tag.', '× the stars per day.') +
          '\n\n'
        : '') +
      title(a) +
      (b ? '\n' + title(b) : '') +
      '\n\n' +
      t(
        'Durchschnitt seit Erstellung, kein gemessener Tageszuwachs.',
        'Averages since creation. Recent growth may differ.',
      ) +
      '\n' +
      [a, b]
        .filter(Boolean)
        .map((p) => 'https://github.com/' + p.id)
        .join('\n') +
      '\nWealthior Labs · GitHub · ' +
      [...new Set([a, b].filter(Boolean).map((p) => p.asOf || source.asOf))].join(' / ')
    );
  }
  function share(b = null) {
    const a = picked;
    shared = b;
    const permalink =
      location.protocol !== 'file:' &&
      !xMode &&
      [a, b]
        .filter(Boolean)
        .every((p) => !p.asOf && source === CURRENT && CURRENT.rows.some((row) => row.id === p.id));
    show(
      t('Grafik und Text', 'Graphic and copy'),
      `<div class="seg format">${btn('wide', 'X / Medium', 'active')}${btn('tall', 'LinkedIn')}</div>
    <canvas id="shareArt"></canvas>
    <textarea id="story" rows="5" aria-label="Post">${esc(storyText(a, b))}</textarea>
    <div class="freshActions">${act('png', 'export', 'PNG', 'primary')}${btn('copy', t('Text kopieren', 'Copy text'), 'light')}${permalink ? btn('deep', t('Link kopieren', 'Copy link'), 'light') : ''}</div>
    <p id="copyhint" class="small" role="status">${permalink ? t('Der Link übernimmt die Projektauswahl. Die Zugriffsrechte der Website bleiben gleich.', 'The link preserves your project selection. Site permissions still apply.') : t('Lokale Suchergebnisse werden nur als Grafik oder Text geteilt.', 'Local results can be shared as images or text.')}</p>`,
    );
    art(false);
  }
  function art(tall) {
    const el = $('shareArt');
    if (!el) return;
    modal.querySelector('[data-do="tall"]').classList.toggle('active', tall);
    modal.querySelector('[data-do="wide"]').classList.toggle('active', !tall);
    drawCard(el, picked, shared, source.asOf, english, tall);
  }
  async function copy(deep) {
    let value = $('story').value;
    if (deep) {
      const url = new URL(location.href);
      url.search = '';
      url.hash = new URLSearchParams({
        project: picked.id,
        ...(shared ? { compare: shared.id } : {}),
      }).toString();
      value = url.href;
    }
    const hint = $('copyhint');
    try {
      await navigator.clipboard.writeText(value);
      hint.textContent = t('Kopiert.', 'Copied.');
    } catch {
      const temp = document.createElement('textarea');
      temp.readOnly = true;
      temp.value = value;
      hint.replaceChildren(temp);
      temp.select();
    }
  }
  function about() {
    show(
      t('Daten und Methode', 'Data and methods'),
      `<div><h3>${t('So liest du die Karte', 'How to read the map')}</h3><p>${t('Weiter rechts bedeutet mehr Stars pro Tag seit Erstellung. Oben liegen Projekte mit vielen Forks je 100 Stars. Die Punktgrösse zeigt die gesamte Star-Zahl. Wähle einen Punkt für Details.', 'Right means more stars per day since creation. Up means more forks per 100 stars. Dot size reflects total stars. Select any project to inspect it.')}</p></div>
   <div><h3>${t('Rangvergleich', 'Rank view')}</h3><p>${t('Die Linien verbinden dasselbe Projekt in zwei Top-10-Listen der gefilterten Auswahl. NEU bedeutet, dass es nur rechts erscheint. Bei Gleichstand entscheidet der Projektname.', 'Lines connect the same repository in the two filtered top ten lists. NEW means the project only appears on the right. Repository names break ties.')}</p></div>
   <div><h3>${t('Gestrichelte Linien', 'Dashed lines')}</h3><p>${fmt(sample.mx)} ${pace()} · ${fmt(sample.my)} ${axis()}. ${t('Die Mediane gelten für die ganze Auswahl vor dem Filtern. Werte ab Median zählen als hoch, null bleibt tief. Beide Achsen verwenden log(1 + Wert).', 'Medians use the full sample before filtering. At or above median counts as high, zero stays low. Both axes use log(1 + value).')}</p></div>
   <div><h3>GitHub · ${dayLabel(source.asOf)}</h3><p>${source.query ? esc(source.query) + ' · ' + t('Bis zu 50 Suchtreffer nach Stars.', 'Up to 50 results sorted by stars.') : t('Die 20 Projekte mit den meisten Stars je GitHub-Thema. Sechs Themen, 120 Treffer, ' + CURRENT.rows.length + ' eindeutige Projekte. Mehrfachtreffer zählen einmal.', 'Top 20 by star count per GitHub topic. Six topics, 120 results, ' + CURRENT.rows.length + ' unique projects. Duplicates count once.')} ${t('Erstellt vor 3 bis 90 UTC-Kalendertagen. Mindestens 20 Stars. Forks und archivierte Repos sind ausgeschlossen. Die Stichprobe bevorzugt populäre Projekte.', 'Created 3 to 90 UTC calendar days ago. Minimum 20 stars. Forks and archived repositories excluded. Selection favours popular projects.')}</p></div>
   <p>${t('Stars geteilt durch Alter ist ein Durchschnitt. Ein Launch kann ihn verzerren. Forks belegen keine produktive Nutzung. Beschreibungen beruhen auf Angaben der Projekte.', 'Stars divided by age is an average. A launch can skew it. Forks do not establish production usage. Descriptions reflect project claims.')}</p>
   <p>${t('X zählt Posts mit GitHub-Link an den sieben vollen UTC-Tagen vor dem Stichtag, ohne Reposts. Nur vollständige Importe erscheinen in dieser Ansicht.', 'X counts posts linking to the repository during seven full UTC days before capture, excluding reposts. Only complete imports appear.')}</p>
   <div class="freshActions">${link('https://docs.github.com/en/rest/search/search#search-repositories', 'GitHub API')}${act('x', 'x', t('Daten importieren', 'Import counts'), 'light')}${act('archive', 'date', t('Zeitreise 2025', 'Replay 2025'), 'light')}</div>`,
    );
  }
  function searchDialog(local = false) {
    show(
      local ? t('Projekte filtern', 'Filter projects') : t('Projekt suchen', 'Find a project'),
      `<form id="freshSearch"><input autofocus id="keyword" autocomplete="off" type="search" placeholder="${t('Stichwort, Projekt oder Sprache', 'Keyword, project or language')}" aria-label="${t('Stichwort', 'Keyword')}" maxlength="70" value="${esc(query)}"/>
  <div class="freshActions">${btn('locate', t('Lokal filtern', 'Filter locally'), local ? 'primary' : 'light')}${act('fetch', 'github', t('GitHub durchsuchen', 'Search GitHub'), local ? 'light' : 'primary')}</div></form>
  <div id="localFound"></div><p class="small" id="noticeFresh" role="status">${t('Die GitHub-Suche sendet dein Stichwort mit einem Aufruf an GitHub und lädt bis zu 50 neue Repos. Ohne Token. X bleibt aus.', 'GitHub search sends your keyword to GitHub in a single request for up to 50 new repos. No token. X stays off.')}</p>`,
    );
    $('freshSearch').onsubmit = (e) => {
      e.preventDefault();
      if (local) applyLocal();
      else fetchRepos();
    };
    $('keyword').onkeydown = (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        if (local) applyLocal();
        else fetchRepos();
      }
    };
    $('keyword').focus();
    $('keyword').oninput = found;
    found();
  }
  function found() {
    const term = $('keyword').value.toLowerCase().trim(),
      matches = sample.rows.filter((p) =>
        [p.id, p.lang, p.desc, ...p.terms, ...p.tags].join(' ').toLowerCase().includes(term),
      );
    $('localFound').innerHTML =
      `<h3>${t('In der Auswahl', 'In this sample')} · ${matches.length}</h3>${matches
        .sort((a, b) => b.pace - a.pace)
        .slice(0, 5)
        .map((p) =>
          btn(
            'searchPick',
            dot(p.group) + '<span>' + esc(p.id) + '</span><small>' + nd(p.stars) + ' ★</small>',
            'foundItem',
            p.id,
          ),
        )
        .join('')}`;
  }
  function clear() {
    tag = '';
    lang = '';
    query = '';
    zone = -1;
    pg = 0;
    expanded = false;
    sortKey = 'pace';
    asc = false;
  }
  function applyLocal() {
    const val = $('keyword').value.trim();
    clear();
    query = val;
    closeDialog();
    renderFresh();
  }
  async function fetchRepos() {
    const q = $('keyword').value.trim().replace(/\s+/g, ' '),
      msg = $('noticeFresh');
    if (!/^[\p{L}\p{N}][\p{L}\p{N} #._+/-]{0,69}$/u.test(q)) {
      msg.textContent = t(
        'Gib ein Thema wie MCP oder local LLM ein.',
        'Enter a topic such as MCP or local LLM.',
      );
      return;
    }
    if (abort) return;
    msg.textContent = t('GitHub wird durchsucht …', 'Searching GitHub …');
    const ctrl = new AbortController();
    abort = ctrl;
    const timer = setTimeout(() => ctrl.abort(), 13000);
    const day = new Date().toISOString().slice(0, 10);
    const filters =
      ' created:' + C.date(day, -90) + '..' + C.date(day, -3) + ' archived:false fork:false stars:>=20';
    const url = new URL('https://api.github.com/search/repositories');
    url.search = new URLSearchParams({ q: q + filters, sort: 'stars', order: 'desc', per_page: 50 });
    try {
      const res = await fetch(url, {
        signal: ctrl.signal,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        redirect: 'error',
      });
      if (!res.ok) throw Error(String(res.status));
      const json = await res.json();
      if (ctrl !== abort) return;
      if (json.incomplete_results) throw Error('partial');
      const rows = D.fromApi(json.items, day, C);
      if (!rows.length) {
        msg.textContent = t(
          'Keine passenden Repos. Probiere einen breiteren Begriff.',
          'No matching repos. Try a broader keyword.',
        );
        return;
      }
      enter({ asOf: day, query: q, rows });
    } catch (e) {
      if (ctrl === abort)
        msg.textContent =
          t(
            'Suche nicht verfügbar. Prüfe die Verbindung oder versuche es später. Die lokale Auswahl bleibt erhalten.',
            'Search unavailable. Check your connection or try later. Local results are unchanged.',
          ) + (/^\d{3}$/.test(e.message) ? ' HTTP ' + e.message : '');
    } finally {
      clearTimeout(timer);
      if (ctrl === abort) abort = null;
    }
  }

  function openX() {
    const repoList = [
      ...(watch
        ? sample.rows.filter((p) => CURRENT.rows.some((r) => r.id === p.id))
        : pool.length
          ? pool
          : sample.rows),
    ];
    const ids = [
      ...new Set([
        ...(picked && !watch ? [picked.id] : []),
        ...repoList.sort((a, b) => b.pace - a.pace).map((p) => p.id),
      ]),
    ].slice(0, 12);
    const covered = source.rows.filter((p) => Number.isSafeInteger(xStats()[p.id])).length;
    show(
      t('X und GitHub', 'X and GitHub'),
      `<p>${t('Posts mit einem Link zum Repository, ohne Reposts. Die Website stellt keine Anfrage an X. Dein Token bleibt im lokalen Terminal.', 'Posts with a repository link, excluding reposts. This site never queries X. Your token stays in your terminal.')}</p>
   <div><h3>${C.date(source.asOf, -7)} / ${C.date(source.asOf, -1)} UTC</h3><p>${covered} / ${source.rows.length} ${t('Projekte vollständig', 'projects complete')}</p></div>
   ${
     ids.length
       ? `<details><summary>${ids.length} ${t('Projekte im Abrufplan', 'projects in collection plan')}</summary><p>${ids.map(esc).join('<br>')}</p></details>
   <p class="small">${t('Optionaler lokaler Abruf. Bei 0,01 USD je Aufruf ca. ', 'Optional local collection. At USD 0.01 per request, about ')}${(ids.length * 0.01).toFixed(2)} USD. ${link('https://docs.x.com/x-api/getting-started/pricing', t('Tarif prüfen', 'Check rate'))} · ${t('Erst START löst den Abruf aus.', 'Only START triggers requests.')}</p>
   ${btn('plan', icon('export') + t('Python-Skript laden', 'Download Python script'), 'light')}<code>python3 Radar-X7.py</code>`
       : ''
   }
   <p class="small">CSV · repo,date,posts · ${t('Für jedes Projekt alle sieben Tage angeben, auch bei null.', 'Include all seven days per project, even if zero.')}</p>
   <input id="xFile" type="file" accept=".csv,text/csv"/><div role="status" id="xError"></div>
   ${covered ? '<div class="freshActions">' + btn('viewX', t('Karte öffnen', 'View map'), 'primary') + btn('clearX', t('Import entfernen', 'Remove import'), 'light') + '</div>' : ''}`,
    );
    const plan = $('modal').querySelector('[data-do=plan]');
    if (plan) plan.onclick = () => download(D.script(ids, source, C, X_SCRIPT), 'Radar-X7.py');
    $('xFile').onchange = async (e) => {
      try {
        const file = e.target.files[0];
        if (!file) return;
        if (file.size > 200000) throw Error();
        const text = await file.text();
        if (!e.target.isConnected) return;
        const counts = D.counts(text, source, C);
        if (!save(xKey(), { ...xStats(), ...counts })) throw Error();
        viewX();
      } catch {
        if ($('xError'))
          $('xError').textContent = t(
            'Import fehlgeschlagen. Prüfe Namen, Tage, Spalten und lokalen Speicher.',
            'Import failed. Check names, dates, columns and browser storage.',
          );
      }
    };
  }
  function viewX() {
    watch = false;
    xMode = true;
    clear();
    closeDialog();
    renderFresh();
  }
  function enter(data = CURRENT, bookmarks = false) {
    stop();
    closeDialog();
    noTip();
    $('map').classList.remove('full');
    $('historyView').hidden = true;
    root.hidden = false;
    fresh = true;
    ranked = false;
    source = data;
    watch = bookmarks;
    selected = '';
    clear();
    xMode = false;
    renderFresh();
    window.scrollTo(0, 0);
  }
  function archive() {
    closeDialog();
    noTip();
    fresh = false;
    expanded = false;
    root.hidden = true;
    $('historyView').hidden = false;
    tab = 'radar';
    clean();
    render();
    window.scrollTo(0, 0);
  }

  function trackRow(p, date) {
    const last = loadKey('last:' + p.id, null);
    const delta = (n) => (n > 0 ? '+' : '') + nd(n);
    let result = '';
    if (last && last.uid === p.uid && last.time?.slice(0, 10) >= date) {
      result = `<div class="diffnums"><b>${delta(last.stars - p.stars)} Stars · ${delta(last.forks - p.forks)} Forks</b><small>${esc(last.time.slice(0, 16).replace('T', ' '))} UTC</small></div>`;
    }
    return `<div class="track"><div class="line"><span>${t('Gespeicherter Stand', 'Saved baseline')}<br>${dayLabel(date)}</span>${act('refresh', 'github', t('Jetzt prüfen', 'Check now'), 'light', p.id)}</div><div role="status" id="latest">${result}</div></div>`;
  }
  async function refresh(btn) {
    if (!picked || !C.validName(picked.id) || btn.disabled) return;
    const p = picked,
      ctrl = new AbortController(),
      timer = setTimeout(() => ctrl.abort(), 12500);
    const info = $('latest');
    btn.disabled = true;
    info.textContent = t('GitHub wird abgefragt …', 'Checking GitHub …');
    try {
      const r = await fetch('https://api.github.com/repos/' + p.id, {
        cache: 'no-cache',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: ctrl.signal,
        redirect: 'error',
      });
      if (!r.ok) throw Error(String(r.status));
      const last = D.check(p, await r.json(), new Date().toISOString());
      if (!info.isConnected) return;
      if (!save('last:' + p.id, last)) throw Error('storage');
      inspect();
    } catch (e) {
      info.textContent =
        t(
          'Stand nicht aktualisiert. GitHub ist nicht erreichbar oder das Projekt hat sich geändert.',
          'Unable to refresh. GitHub is unavailable or the project changed.',
        ) + (/^\d{3}$/.test(e.message) ? ' HTTP ' + e.message : '');
    } finally {
      clearTimeout(timer);
      btn.disabled = false;
    }
  }

  function bookmark(id) {
    let p = sample.rows.find((p) => p.id === id);
    if (!p) return;
    if (saved.has(id)) {
      saved.delete(id);
      delete custom[id];
      save('last:' + id, null);
    } else {
      saved.add(id);
      custom[id] = { ...source.rows.find((row) => row.id === id), asOf: source.asOf };
    }
    if (!save('watch', [...saved]) || !save('savedRepos', custom))
      toast(t('Nur in dieser Sitzung gespeichert.', 'Saved for this session only.'));
    else
      toast(
        saved.has(id)
          ? t('Auf deiner Merkliste', 'Saved to watchlist')
          : t('Aus der Merkliste entfernt', 'Removed from watchlist'),
      );
    if (watch) renderFresh();
    else {
      inspect();
      tableView();
    }
  }
  function pick(id, from) {
    const keepFocus = from === 'point' && document.activeElement?.matches('.point:focus-visible');
    noTip();
    closeDialog();
    if (from === 'searchPick') clear();
    if (from === 'switch' && !sample.rows.some((p) => p.id === id)) enter();
    if (from === 'switch' && !visible.some((p) => p.id === id)) clear();
    selected = id;
    if (expanded || from === 'switch' || from === 'searchPick') {
      expanded = false;
      renderFresh();
    } else {
      score();
      inspect();
      tableView();
      draw();
    }
    if (keepFocus) $('scatter').querySelector('.chosen')?.focus({ preventScroll: true });
    else if (innerWidth <= 900) $('inspector').scrollIntoView({ block: 'nearest' });
    else if (from !== 'point') $('exploreMap').scrollIntoView({ block: 'nearest' });
  }
  document.addEventListener('change', (e) => {
    if (e.target.id === 'language') {
      lang = e.target.value;
      zone = -1;
      pg = 0;
      renderFresh();
    }
    if (e.target.id === 'peer') compare(e.target.value);
  });
  document.addEventListener(
    'click',
    (e) => {
      const el = e.target.closest('[data-do],[data-act]');
      if (!el) return;
      let k = el.dataset.do,
        v = el.dataset.v;
      if (el.dataset.act === 'discover' || el.dataset.act === 'home') k = 'reset';
      if (!fresh && k !== 'reset') return;
      if (!k) k = { help: 'about', lang: 'translate', search: 'search' }[el.dataset.act];
      if (!k || k === 'plan') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      noTip();
      switch (k) {
        case 'reset':
          enter();
          break;
        case 'archive':
          archive();
          break;
        case 'saved':
          enter(CURRENT, true);
          break;
        case 'about':
          about();
          break;
        case 'search':
          searchDialog();
          break;
        case 'local':
          searchDialog(true);
          break;
        case 'fetch':
          fetchRepos();
          break;
        case 'locate':
          applyLocal();
          break;
        case 'unquery':
          query = '';
          renderFresh();
          break;
        case 'mark':
          bookmark(v);
          break;
        case 'refresh':
          refresh(el);
          break;
        case 'compare':
          compare(v);
          break;
        case 'point':
        case 'row':
        case 'searchPick':
        case 'switch':
          pick(v, k);
          break;
        case 'topic':
          tag = v;
          zone = -1;
          pg = 0;
          renderFresh();
          break;
        case 'zone':
          zone = zone === +v ? -1 : +v;
          pg = 0;
          renderFresh();
          break;
        case 'sort':
          asc = sortKey === v ? !asc : false;
          sortKey = v;
          pg = 0;
          score();
          tableView();
          break;
        case 'page':
          pg += Number(v);
          tableView();
          break;
        case 'translate':
          english = !english;
          save('en', english);
          renderFresh();
          break;
        case 'ranks':
          ranked = !ranked;
          renderFresh();
          break;
        case 'expand':
          expanded = !expanded;
          renderFresh();
          break;
        case 'gh':
          if (xMode) {
            xMode = false;
            clear();
            renderFresh();
          }
          break;
        case 'x':
          openX();
          break;
        case 'viewX':
          viewX();
          break;
        case 'clearX':
          save(xKey(), {});
          xMode = false;
          clear();
          closeDialog();
          renderFresh();
          break;
        case 'csv':
          csv();
          break;
        case 'share':
          share();
          break;
        case 'sharePair':
          share(compared);
          break;
        case 'tall':
        case 'wide':
          art(k === 'tall');
          break;
        case 'png':
          $('shareArt').toBlob((b) => {
            if (b)
              download(b, 'Wealthior-' + picked.name + (shared ? '-vs-' + shared.name : '') + '.png');
          });
          break;
        case 'copy':
        case 'deep':
          copy(k === 'deep');
          break;
      }
    },
    true,
  );
  document.addEventListener(
    'keydown',
    (e) => {
      if (!fresh) return;
      if (e.key === 'Escape' && !modal.open) {
        e.stopImmediatePropagation();
        if (expanded) {
          expanded = false;
          renderFresh();
        }
        noTip();
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!modal.open) searchDialog();
      }
    },
    true,
  );
  function openLink() {
    const qs = new URLSearchParams(location.hash.slice(1));
    enter();
    if (CURRENT.rows.some((p) => p.id === qs.get('project'))) {
      selected = qs.get('project');
      renderFresh();
      if (visible.some((p) => p.id === qs.get('compare') && p.id !== selected))
        compare(qs.get('compare'));
    }
  }
  window.addEventListener('hashchange', openLink);
  if(location.hash==='#replay')archive();else openLink();
})();
