'use strict';
function toggleSaved(id) {
  if (saved.has(id)) saved.delete(id);
  else saved.add(id);
  if (!save('watch', [...saved]))
    toast(t('Nur in dieser Sitzung gespeichert.', 'Saved for this session only.'));
  update();
}
function switchToX() {
  closeDialog();
  mode = 'x';
  group = -1;
  page = 0;
  resetPlot();
  render();
}
function setDay(i) {
  day = C.clamp(i, C.minIndex(days), 111);
  page = 0;
  noTip();
  update();
}
function play() {
  if (timer) {
    stop();
    return;
  }
  noTip();
  if (day >= 111) setDay(C.minIndex(days));
  timer = setInterval(
    () => {
      setDay(day + 1);
      if (day >= 111) stop();
    },
    reduce.matches ? 750 : 360,
  );
  renderPlay();
}
document.addEventListener('click', (e) => {
  if (e.target === modal) {
    const r = modal.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      closeDialog();
    return;
  }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const { act, v, id } = el.dataset;
  if (act !== 'play') stop();
  noTip();
  switch (act) {
    case 'home':
    case 'radar':
    case 'mark':
      closeDialog();
      tab = act === 'mark' ? 'mark' : 'radar';
      clean();
      if (act === 'home') {
        day = 111;
        days = 7;
        mode = 'gh';
      }
      render();
      break;
    case 'db':
    case 'source':
      source();
      break;
    case 'recent':
      recent();
      break;
    case 'archive':
      dataset(ARCHIVE);
      break;
    case 'cached':
      try {
        dataset(C.validateDataset(loadKey('github', null)));
      } catch {
        closeDialog();
        toast(t('Datensatz ungültig.', 'Invalid dataset.'));
      }
      break;
    case 'snapshot':
      download(JSON.stringify(ds), 'Radar-' + ds.kind + '-' + date(111) + '.json', 'application/json');
      break;
    case 'ghscript':
      download(GITHUB_SCRIPT, 'Radar-GitHub.py');
      break;
    case 'loadGH':
      $('fileGH').click();
      break;
    case 'help':
      help();
      break;
    case 'lang':
      english = !english;
      save('en', english);
      render();
      break;
    case 'search':
      search(false, $('query')?.value ?? q);
      break;
    case 'searchLive':
      search(true, $('query')?.value ?? q);
      break;
    case 'topic':
      topic = v;
      q = '';
      page = 0;
      resetPlot();
      render();
      $('topics').querySelector('.active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      break;
    case 'period':
      days = +v;
      day = Math.max(day, C.minIndex(days));
      page = 0;
      resetPlot();
      render();
      break;
    case 'gh':
      mode = 'gh';
      group = -1;
      resetPlot();
      render();
      break;
    case 'x':
      if (mode === 'x' || !Object.keys(signals).length) xDialog();
      else switchToX();
      break;
    case 'activateX':
      switchToX();
      break;
    case 'deleteX':
      signals = {};
      save('x:' + signature(), {});
      mode = 'gh';
      group = -1;
      closeDialog();
      render();
      break;
    case 'importX':
      xDialog();
      break;
    case 'loadX':
      $('fileX').click();
      break;
    case 'template':
      download(
        'repo,date,posts\n' +
          planProjects()
            .flatMap((id) => Array.from({ length: 112 }, (_, i) => id + ',' + date(i) + ','))
            .join('\n'),
        'Radar-X-template.csv',
        'text/csv',
      );
      break;
    case 'script': {
      const ids = planProjects();
      if (!ids.length || !ids.every(C.validName)) return;
      download(
        X_SCRIPT.replace('__START__', ds.start).replace('__PROJECTS__', JSON.stringify(ids)),
        'Radar-X.py',
      );
      break;
    }
    case 'filter':
      filters();
      break;
    case 'group':
      modal.querySelectorAll('[data-act=group]').forEach((b) => {
        b.style.borderColor = b === el ? '#55eaba' : '#303945';
        b.setAttribute('aria-pressed', String(b === el));
      });
      break;
    case 'apply':
      if (!$('floor').reportValidity()) return;
      floor = +$('floor').value;
      group = +modal.querySelector('[data-act=group][aria-pressed=true]').dataset.v;
      page = 0;
      closeDialog();
      render();
      break;
    case 'clear':
      clean();
      closeDialog();
      render();
      break;
    case 'out':
    case 'in':
    case 'resetZoom':
      if (act === 'resetZoom') resetPlot();
      else zoom = C.clamp(zoom + (act === 'in' ? 0.5 : -0.5), 1, 3);
      drawRadar(filtered.filter((p) => !p.empty));
      break;
    case 'full':
      $('map').classList.toggle('full');
      resetPlot();
      renderControls();
      break;
    case 'play':
      play();
      break;
    case 'date':
      show(
        t('Stichtag', 'Cut-off'),
        '<input aria-label="UTC" type="date" id="dt" min="' +
          date(C.minIndex(days)) +
          '" max="' +
          date(111) +
          '" value="' +
          date(day) +
          '" required><p class="small">' +
          pretty(C.minIndex(days), true) +
          ' / ' +
          pretty(111, true) +
          ' · UTC</p>' +
          control('setDay', t('Anzeigen', 'Show'), true),
      );
      break;
    case 'setDay':
      if ($('dt').reportValidity()) {
        setDay((Date.parse($('dt').value) - Date.parse(ds.start)) / C.DAY);
        closeDialog();
      }
      break;
    case 'project':
      project(id);
      break;
    case 'save':
      toggleSaved(id);
      break;
    case 'detailSave':
      toggleSaved(focusID);
      project(focusID);
      break;
    case 'card':
      exportCard();
      break;
    case 'table':
      $('directory').scrollIntoView({ behavior: reduce.matches ? 'instant' : 'smooth' });
      break;
    case 'csv':
      exportCsv();
      break;
    case 'sort':
      if (v === sort) dir *= -1;
      else {
        sort = v;
        dir = sort === 'name' || sort === 'group' ? 1 : -1;
      }
      page = 0;
      renderTable();
      break;
    case 'prev':
    case 'next':
      page += act === 'prev' ? -1 : 1;
      renderTable();
      $('directory').scrollIntoView();
      break;
    case 'close':
      closeDialog();
      break;
  }
});
document.addEventListener('change', async (e) => {
  const el = e.target;
  if (el.id !== 'fileGH' && el.id !== 'fileX') return;
  const file = el.files[0];
  if (!file) return;
  try {
    if (file.size > 2500000) throw Error();
    const raw = await file.text();
    if (!el.isConnected) return;
    if (el.id === 'fileGH') {
      const data = JSON.parse(raw);
      if (data.kind === 'archive' && raw === JSON.stringify(ARCHIVE)) dataset(ARCHIVE);
      else {
        const valid = C.validateDataset(data);
        save('github', valid);
        dataset(valid);
      }
    } else {
      const parsed = C.parseCSV(raw, ds);
      const next = { ...signals };
      for (const [key, a] of Object.entries(parsed))
        next[key] = a.map((v, i) => v ?? signals[key]?.[i] ?? null);
      if (!Object.values(next).some((a) => a.slice(day + 1 - days, day + 1).every(Number.isSafeInteger)))
        throw Error();
      signals = next;
      const ok = save('x:' + signature(), signals);
      switchToX();
      toast(
        ok
          ? t('X-Daten lokal gespeichert.', 'X data saved locally.')
          : t('Nur für diese Sitzung verfügbar.', 'Session only.'),
      );
    }
  } catch {
    error(
      el.id === 'fileX'
        ? t(
            'CSV prüfen. Pro Projekt und UTC-Tag genau eine Zahl, auch bei null. Mindestens ein kompletter Zeitraum ist erforderlich.',
            'Check CSV. One count per project and UTC date, including zeros. Include at least one complete window.',
          )
        : t('Ungültiges GitHub-JSON.', 'Invalid GitHub JSON.'),
    );
  }
  el.value = '';
});
$('find').addEventListener('input', (e) => {
  stop();
  q = e.target.value;
  page = 0;
  update();
});
$('range').addEventListener('input', (e) => {
  stop();
  setDay(+e.target.value);
});
document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (!modal.open) search();
  }
  if (e.key === 'Escape' && !modal.open) {
    stop();
    noTip();
    $('map').classList.remove('full');
    renderControls();
  }
});
window.addEventListener('scroll', noTip, { passive: true });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stop();
});
signals = loadKey('x:' + signature(), {});
render();
document.fonts.ready.then(() => {
  drawRadar(filtered.filter((p) => !p.empty));
  drawTimeline();
});
