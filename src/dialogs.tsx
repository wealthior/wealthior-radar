import React, { useEffect, useState, useRef } from 'react';
import {
  X,
  Download,
  Check,
  ArrowUpRight,
  ClipboardCopy,
  ExternalLink,
  LockKeyhole,
  Search,
  Link,
  Terminal,
  FileCode2,
  Upload,
  GitFork,
  Star,
  Bookmark,
  ChartNoAxesCombined,
  Share2,
  Scale,
} from 'lucide-react';
import {
  Row,
  XMap,
  parseX,
  date,
  stamp,
  num,
  signed,
  repo,
  xsearch,
  github,
  download,
  iso,
  hsearch,
  day,
  valid,
  fromGH,
  measure,
  Project,
} from './data';
import { Avatar, History } from './visuals';
import { draw, shareText } from './share';
type T = (a: string, b: string) => string;
export function XLogo() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.9 2h3.5l-7.7 8.8L23.7 22h-7l-5.5-7.2L4.9 22H1.4l8.2-9.4L.9 2h7.2l5 6.5L18.9 2Zm-1.3 18h1.9L7.1 3.9H5.2Z" />
    </svg>
  );
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="paper">
        <div className="dialogtitle between">
          <h2>{title}</h2>
          <button aria-label="Close" className="icon" onClick={close}>
            <X />
          </button>
        </div>
        <div className="content">{children}</div>
      </div>
    </dialog>
  );
}
export function Copy({ body, label }: { body: string; label: string }) {
  const [ok, set] = useState(false),
    [fallback, manual] = useState(false);
  return (
    <>
      <button
        className="secondary"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(body);
            set(true);
            setTimeout(() => set(false), 2100);
          } catch {
            manual(true);
          }
        }}
      >
        {ok ? <Check /> : <ClipboardCopy />}
        {ok ? 'OK' : label}
      </button>
      {fallback && (
        <input
          aria-label={label}
          className="field"
          value={body}
          readOnly
          onFocus={(e) => e.target.select()}
        />
      )}
    </>
  );
}
export function XImport({
  r,
  rows,
  x,
  update,
  t,
}: {
  r: Row;
  rows: Row[];
  x: XMap;
  update: (map: XMap) => void;
  t: T;
}) {
  const [ids, choose] = useState([r.name]),
    [err, error] = useState('');
  const cmd = 'python3 radar_x.py ' + ids.join(' ');
  const [paste, editPaste] = useState('');
  async function read(file?: File, raw?: string) {
    if (!file && !raw) return;
    try {
      if (file && (file.size > 210000 || !file.name.toLowerCase().endsWith('.csv'))) throw Error();
      const merged = parseX(file ? await file.text() : raw || '', rows);
      const same = Object.values(x).every((item) => item.start === Object.values(merged)[0].start);
      if (
        !same &&
        !confirm(
          t(
            'Replace the earlier X window with this one?',
            'Den früheren X-Zeitraum durch diesen ersetzen?',
          ),
        )
      )
        return;
      update({ ...(same ? x : {}), ...merged });
    } catch {
      error(
        t(
          'Check the CSV. Use tracked project names and seven consecutive, completed UTC days for every repository.',
          'CSV prüfen. Pro bekanntem Projekt genau sieben aufeinanderfolgende, abgeschlossene UTC-Tage angeben.',
        ),
      );
    }
  }
  return (
    <>
      <div>
        <h3>{t('Read the conversation', 'Diskussion ansehen')}</h3>
        <p>
          {t(
            'Open the search on X for links to this repository. No developer account required.',
            'Öffne die Suche auf X nach Links zu diesem Projekt. Du brauchst keinen Entwicklerzugang.',
          )}
        </p>
      </div>
      <a className="secondary" href={xsearch(r)} target="_blank" rel="noreferrer">
        <XLogo />
        {t('Find posts about ', 'Posts zu ')}
        {repo(r)}
        <ArrowUpRight />
      </a>
      <hr />
      <div>
        <h3>
          <LockKeyhole />
          {t('Private analysis with your own X account', 'Private Auswertung mit eigenem X-Zugang')}
        </h3>
        <p>
          {t(
            'Optional. Enter your app-only Bearer Token in your terminal. Only api.x.com receives it. This page reads counts from a CSV, never your token.',
            'Optional. Gib den App-only Bearer Token im Terminal ein. Nur api.x.com erhält ihn. Diese Seite liest ausschliesslich die Zahlen aus der CSV.',
          )}
        </p>
      </div>
      <details open>
        <summary>
          {t('1. Pick up to 12 projects', '1. Bis zu 12 Projekte auswählen')} · {ids.length}/12
        </summary>
        <div className="xlist">
          {[r, ...rows.filter((p) => p.name !== r.name)].map((p) => (
            <label key={p.name}>
              <input
                type="checkbox"
                checked={ids.includes(p.name)}
                disabled={ids.length >= 12 && !ids.includes(p.name)}
                onChange={() =>
                  choose(ids.includes(p.name) ? ids.filter((s) => s !== p.name) : [...ids, p.name])
                }
              />
              {p.name}
            </label>
          ))}
        </div>
        <small>
          {t('Estimated', 'Geschätzt')} <b>USD {(ids.length * 0.01).toFixed(2)}</b> ·{' '}
          {t(
            'One Counts All request per project, charged to your X credits.',
            'Ein Counts-All-Aufruf pro Projekt auf deine Rechnung.',
          )}{' '}
          <a
            className="textlink"
            href="https://docs.x.com/x-api/getting-started/pricing"
            target="_blank"
            rel="noreferrer"
          >
            {t('Check pricing', 'Tarife prüfen')} ↗
          </a>
        </small>
      </details>
      <div>
        <h3>{t('2. Review and run locally', '2. Prüfen und lokal ausführen')}</h3>
        <p>
          {t(
            'Python 3.10+. In the download folder, run the command. Inspect the code first. Nothing is sent until you type START and enter your token.',
            'Python ab 3.10. Prüfe den Code und führe den Befehl im Downloadordner aus. Erst nach START und der Token-Eingabe wird X abgefragt.',
          )}
        </p>
      </div>
      <div className="actions">
        <a href="./radar_x.py" download="radar_x.py" className="secondary">
          <Download />
          radar_x.py
        </a>
        <a className="textlink" href="./radar_x.txt" target="_blank" rel="noreferrer">
          <FileCode2 />
          {t('View source', 'Code ansehen')}
        </a>
      </div>
      {ids.length > 0 && (
        <div className="terminal">
          <code>{cmd}</code>
          <Copy body={cmd} label={t('Copy command', 'Befehl kopieren')} />
        </div>
      )}
      <div>
        <h3>{t('3. Import totals', '3. Zahlen importieren')}</h3>
        <p>
          {t(
            'Seven complete UTC days of posts linking to each repository, excluding reposts. Counts stay in this browser.',
            'Sieben volle UTC-Tage mit Projektlinks, ohne Reposts. Die Daten bleiben in diesem Browser.',
          )}
        </p>
      </div>
      <label className="primary file">
        <Upload />
        {t('Import counts CSV', 'CSV importieren')}
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={(e) => {
            read(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </label>
      <details className="paste">
        <summary>{t('Paste CSV instead', 'CSV direkt einfügen')}</summary>
        <p>
          {t(
            'Paste the counts only. Never paste API keys.',
            'Nur die CSV-Zahlen einfügen. Niemals API-Schlüssel eingeben.',
          )}
        </p>
        <textarea
          className="field"
          placeholder="repo,date,posts"
          aria-label="CSV"
          rows={4}
          autoComplete="off"
          spellCheck={false}
          value={paste}
          onChange={(e) => editPaste(e.target.value)}
          maxLength={210000}
        />
        <button className="secondary" disabled={!paste.trim()} onClick={() => read(undefined, paste)}>
          {t('Check and import', 'Prüfen und importieren')}
        </button>
      </details>
      {err && <p role="alert">{err}</p>}
      {Object.keys(x).length > 0 && (
        <button className="textlink" onClick={() => update({})}>
          {t('Clear local X counts', 'Lokale X-Zahlen löschen')}
        </button>
      )}
    </>
  );
}
export function SearchPanel({
  rows,
  filter,
  choose,
  t,
  githubResult,
}: {
  rows: Row[];
  filter: (v: string) => void;
  choose: (p: Row) => void;
  t: T;
  githubResult: (repos: Project[], term: string) => void;
}) {
  const [q, query] = useState(''),
    [status, msg] = useState(''),
    [busy, setBusy] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const local = rows.filter((p) =>
    [p.name, p.language, ...p.tags, p.description]
      .join(' ')
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  );
  async function remote() {
    const term = q.trim();
    if (!/^[\p{L}\p{N}][\p{L}\p{N} #._+/-]{0,69}$/u.test(term)) {
      msg(t('Enter a topic, for example MCP.', 'Gib ein Thema wie MCP ein.'));
      return;
    }
    const ctl = new AbortController();
    controller.current = ctl;
    setBusy(true);
    msg('');
    const timer = setTimeout(() => ctl.abort(), 12500);
    try {
      const now = Math.floor(Date.now() / 1000),
        params = new URLSearchParams({
          q:
            term +
            ' created:' +
            iso(now - 90 * day) +
            '..' +
            iso(now - 3 * day) +
            ' archived:false fork:false stars:>=20',
          sort: 'stars',
          order: 'desc',
          per_page: '50',
        });
      const res = await fetch('https://api.github.com/search/repositories?' + params, {
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        redirect: 'error',
        signal: ctl.signal,
      });
      if (!res.ok) throw Error();
      const data = await res.json();
      if (data.incomplete_results) throw Error();
      const picks = fromGH(data.items, now);
      if (!picks.length) {
        msg(t('No projects matched that search.', 'Keine passenden Projekte.'));
        return;
      }
      githubResult(picks, term);
    } catch {
      msg(
        t(
          'GitHub is unavailable or rate limited. Try again later or use local search.',
          'GitHub ist nicht erreichbar oder limitiert. Nutze die lokale Suche oder versuche es später.',
        ),
      );
    } finally {
      clearTimeout(timer);
      setBusy(false);
    }
  }
  return (
    <>
      <input
        className="field"
        autoFocus
        value={q}
        maxLength={70}
        aria-label={t('Keyword', 'Suchbegriff')}
        placeholder={t('Repository, topic or language', 'Projekt, Thema oder Sprache')}
        onChange={(e) => query(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !busy) {
            if (local.length) filter(q);
            else remote();
          }
        }}
      />
      <div className="actions">
        <button className="primary" disabled={!local.length} onClick={() => filter(q)}>
          {t('Filter', 'Filtern')} · {local.length}
        </button>
        <button className="secondary" disabled={busy} onClick={remote}>
          <Search />
          {busy ? t('Searching…', 'Suche läuft…') : t('Search GitHub', 'GitHub durchsuchen')}
        </button>
      </div>
      {status && <p role="alert">{status}</p>}
      <div className="found">
        {local.slice(0, 6).map((p) => (
          <button key={p.uid} onClick={() => choose(p)}>
            <Avatar p={p} />
            <b>{p.name}</b>
            <small>{num(p.stars)} ★</small>
          </button>
        ))}
      </div>
      <small>
        {t(
          'GitHub search sends only your query directly to GitHub. Up to 50 public projects, 3 to 90 days old and at least 20 stars. No paid API calls.',
          'Die externe Suche sendet deine Anfrage direkt an GitHub. Bis zu 50 öffentliche Projekte, 3 bis 90 Tage alt mit mindestens 20 Stars. Keine kostenpflichtigen Aufrufe.',
        )}
      </small>
    </>
  );
}
export function Social({ p, openX, t, x }: { p: Row; openX: () => void; t: T; x: XMap }) {
  const days = x[p.name];
  return (
    <div className="network">
      <div className="between">
        <h3>{t('Community', 'Community')}</h3>
        <button className="textlink" onClick={openX}>
          <XLogo />
          {t('Import counts', 'Zahlen importieren')}
        </button>
      </div>
      <a className="networkRow" target="_blank" rel="noreferrer" href={xsearch(p)}>
        <XLogo />
        <span>{t('Posts linking to this repo', 'Posts mit Projektlink')}</span>
        <b>{p.posts ?? t('Search X', 'X öffnen')}</b> <ArrowUpRight />
      </a>
      {days && (
        <div>
          <small>
            {days.start} / {iso(Date.parse(days.start) / 1000 + 6 * day)} UTC
          </small>
          <div className="week">
            {days.days.map((n, i) => (
              <div key={i}>
                <b>{n}</b>
                <i style={{ height: 3 + (28 * n) / Math.max(...days.days, 1) }} />
                <small>{iso(Date.parse(days.start) / 1000 + i * day).slice(-2)}</small>
              </div>
            ))}
          </div>
        </div>
      )}
      {p.hn.length ? (
        p.hn.map((story) => (
          <a
            key={story.id}
            target="_blank"
            rel="noreferrer"
            className="networkRow"
            href={'https://news.ycombinator.com/item?id=' + story.id}
          >
            <i className="hn">Y</i>
            <span>Hacker News · {story.points} pts</span>
            <b>
              {story.comments} {t('comments', 'Kommentare')}
            </b>
            <ArrowUpRight />
          </a>
        ))
      ) : (
        <a className="networkRow" target="_blank" rel="noreferrer" href={hsearch(p)}>
          <i className="hn">Y</i>
          <span>Hacker News</span>
          <b>{t('Search', 'Suchen')}</b>
          <ArrowUpRight />
        </a>
      )}
    </div>
  );
}
export function Compare({
  p,
  q,
  options,
  change,
  t,
  de,
  share,
  show,
}: {
  p: Row;
  q: Row;
  options: Row[];
  change: (p: Row) => void;
  t: T;
  de: boolean;
  share: () => void;
  show: () => void;
}) {
  const comparable =
    p.base && q.base && Math.abs(p.base[0] - q.base[0]) < 3600 && Math.abs(p.now - q.now) < 3600;
  const metrics: [string, number | null, number | null][] = [
    ['Stars', p.stars, q.stars],
    ['Forks', p.forks, q.forks],
    [t('Net stars', 'Stars netto'), comparable ? p.delta : null, comparable ? q.delta : null],
    [t('Net forks', 'Forks netto'), comparable ? p.forkDelta : null, comparable ? q.forkDelta : null],
    ['X · 7d', p.posts, q.posts],
  ];
  return (
    <>
      <div className="duo">
        <div>
          <Avatar p={p} />
          <strong>{repo(p)}</strong>
          <small>{p.name.split('/')[0]}</small>
        </div>
        <div>
          <Avatar p={q} />
          <select
            aria-label={t('Second project', 'Zweites Projekt')}
            value={q.uid}
            onChange={(e) => {
              change(options.find((k) => k.uid === +e.target.value)!);
            }}
          >
            {options
              .filter((k) => k.uid !== p.uid)
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((k) => (
                <option key={k.uid} value={k.uid}>
                  {k.name}
                </option>
              ))}
          </select>
          <small>{q.name.split('/')[0]}</small>
        </div>
      </div>
      <div className="metrics">
        {metrics
          .filter((v) => v[1] != null && v[2] != null)
          .map(([text, a, b], i) => {
            const max = Math.max(1, Math.abs(a!), Math.abs(b!));
            return (
              <div key={text}>
                <b>{(text.includes('Net ') || text.includes(' netto') ? signed : num)(a!, de)}</b>
                <span>{text}</span>
                <b>{(text.includes('Net ') || text.includes(' netto') ? signed : num)(b!, de)}</b>
                <i>
                  <u style={{ width: (100 * Math.abs(a!)) / max + '%' }} />
                </i>
                <i>
                  <u style={{ width: (100 * Math.abs(b!)) / max + '%' }} />
                </i>
              </div>
            );
          })}
      </div>
      <p>
        {comparable
          ? stamp(p.base![0], de) + ' → ' + stamp(p.now, de)
          : t(
              'No matching time windows. Only totals are compared.',
              'Kein gemeinsamer Zeitraum. Es werden nur Bestände verglichen.',
            )}
      </p>
      <div className="actions">
        <button onClick={show} className="secondary">
          {t('Open', 'Öffnen')} {repo(q)}
        </button>
        <button className="primary" onClick={share}>
          <Share2 />
          {t('Share comparison', 'Vergleich teilen')}
        </button>
      </div>
    </>
  );
}
export function Share({ a, b, de, t, link }: { a: Row; b?: Row; de: boolean; t: T; link?: string }) {
  const [portrait, tall] = useState(false),
    ref = useRef<HTMLCanvasElement>(null),
    [text, edit] = useState(shareText(a, b, de));
  useEffect(() => {
    let current = true;
    document.fonts.ready.then(() => {
      if (current && ref.current) draw(ref.current, a, b, de, portrait);
    });
    return () => {
      current = false;
    };
  }, [a, b, de, portrait]);
  return (
    <>
      <div className="segment">
        <button className={!portrait ? 'chosen' : ''} onClick={() => tall(false)}>
          X / Medium
        </button>
        <button className={portrait ? 'chosen' : ''} onClick={() => tall(true)}>
          LinkedIn
        </button>
      </div>
      <canvas ref={ref} className="shareArt" />
      <textarea
        aria-label="Post"
        className="field"
        rows={4}
        value={text}
        onChange={(e) => edit(e.target.value)}
      />
      <div className="actions">
        <button
          className="primary"
          onClick={() =>
            ref.current?.toBlob((blob) => {
              if (blob) download(blob, 'Radar-' + repo(a) + (b ? '-' + repo(b) : '') + '.png');
            })
          }
        >
          <Download />
          PNG
        </button>
        <Copy body={text} label={t('Copy text', 'Text kopieren')} />
        {link && <Copy body={link} label={t('Copy link', 'Link kopieren')} />}
      </div>
      <small>
        {t(
          'The PNG freezes this reading. Project links open the latest available data.',
          'Das PNG hält diesen Stand fest. Projektlinks zeigen die neuesten verfügbaren Daten.',
        )}
      </small>
    </>
  );
}
