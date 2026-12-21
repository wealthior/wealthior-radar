export type Point = [number, number, number];
export type Project = {
  uid: number;
  name: string;
  tags: string[];
  language: string;
  avatar: number;
  created: string;
  pushed: string;
  license: string;
  description: string;
  history: Point[];
  hn: { id: string; points: number; comments: number; time: number }[];
  release?: { tagName: string; publishedAt: string } | null;
  seed?: boolean;
};
export type Feed = { stamp: number; hnAt: number | null; version: number; rows: Project[] };
export type Range = 0 | 1 | 7 | 30;
export type XMap = Record<string, { start: string; days: number[] }>;
export const topics = ['ai-agents', 'llm', 'developer-tools', 'react', 'self-hosted', 'automation'];
export const names = ['AI Agents', 'LLMs', 'Dev Tools', 'React', 'Self-hosted', 'Automation'];
export const colors = ['#53e9bd', '#ae99ff', '#ffb365', '#64bafa', '#f58da8', '#b5d96f'];
export const locale = (de: boolean) => (de ? 'de-CH' : 'en-US');
export const num = (value: number, de = false) => value.toLocaleString(locale(de));
export const signed = (v: number, de = false) => (v > 0 ? '+' : '') + num(v, de);
export const date = (sec: number, de = false, year = false) =>
  new Date(sec * 1000).toLocaleDateString(locale(de), {
    day: 'numeric',
    month: 'short',
    year: year ? 'numeric' : undefined,
    timeZone: 'UTC',
  });
export const iso = (sec: number) => new Date(sec * 1000).toISOString().slice(0, 10);
export const stamp = (sec: number, de = false) =>
  date(sec, de) + ' · ' + new Date(sec * 1000).toISOString().slice(11, 16) + ' UTC';
export const day = 86400;
export const repo = (p: Project) => p.name.split('/')[1];
export const github = (p: Project) => 'https://github.com/' + p.name;
export const xsearch = (p: Project) =>
  'https://x.com/search?src=typed_query&f=live&q=' +
  encodeURIComponent('url:"' + github(p) + '" -is:retweet');
export const hsearch = (p: Project) =>
  'https://hn.algolia.com/?query=' + encodeURIComponent('github.com/' + p.name) + '&type=story';
export const valid = (s: string) =>
  /^[\w-]{1,39}\/[\w.-]{1,100}$/.test(s) && !['.', '..'].includes(s.split('/')[1]);
export function baseline(points: Point[], window: Range) {
  const now = points.at(-1)!;
  if (points.length < 2) return null;
  if (window === 0) return points[0];
  const target = now[0] - window * day;
  const best = points
    .slice(0, -1)
    .reduce((a, b) => (Math.abs(b[0] - target) < Math.abs(a[0] - target) ? b : a));
  return Math.abs(best[0] - target) <= 4 * 3600 ? best : null;
}
export function measure(p: Project, window: Range, x: XMap = {}) {
  const end = p.history.at(-1)!,
    base = baseline(p.history, window);
  const delta = base ? end[1] - base[1] : null,
    forkDelta = base ? end[2] - base[2] : null;
  const percent = base && base[1] && delta !== null ? (100 * delta) / base[1] : null;
  const social = x[p.name]?.days;
  return {
    ...p,
    now: end[0],
    stars: end[1],
    forks: end[2],
    delta,
    percent,
    forkDelta,
    base,
    posts: social ? social.reduce((n, a) => n + a, 0) : null,
    points: p.hn.reduce((n, a) => n + a.points, 0),
  };
}
export type Row = ReturnType<typeof measure>;
export function checkedFeed(raw: Feed) {
  if (
    raw.version !== 3 ||
    !Number.isSafeInteger(raw.stamp) ||
    !Array.isArray(raw.rows) ||
    raw.rows.length < 1 ||
    raw.rows.length > 500
  )
    throw Error('Feed');
  const ids = new Set<number>();
  for (const p of raw.rows) {
    if (
      !valid(p.name) ||
      !Number.isSafeInteger(p.uid) ||
      ids.has(p.uid) ||
      !Array.isArray(p.history) ||
      !p.history.length ||
      !p.history.every(
        (h, i) =>
          h.length === 3 &&
          h.every((n) => Number.isSafeInteger(n) && n >= 0) &&
          (!i || h[0] > p.history[i - 1][0]),
      ) ||
      p.history.at(-1)?.[0] !== raw.stamp ||
      !p.tags.every((t) => topics.includes(t)) ||
      !Array.isArray(p.hn) ||
      !p.hn.every((s) => /^\d+$/.test(s.id))
    )
      throw Error('Row');
    ids.add(p.uid);
  }
  return raw;
}
export function parseX(csv: string, items: Project[], now = Date.now()) {
  const lines = csv
    .trim()
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/);
  if (lines.shift() !== 'repo,date,posts' || !lines.length || lines.length > 7 * 500)
    throw Error('Header');
  const sets = new Map<string, Map<number, number>>(),
    known = new Set(items.map((p) => p.name));
  for (const line of lines) {
    const fields = line.split(','),
      [id, when, count] = fields;
    const d = Date.parse(when);
    if (
      fields.length !== 3 ||
      !known.has(id) ||
      !Number.isFinite(d) ||
      iso(d / 1000) !== when ||
      !/^\d{1,10}$/.test(count) ||
      d + day * 1000 > now
    )
      throw Error('Row');
    if (!sets.has(id)) sets.set(id, new Map());
    const set = sets.get(id)!;
    if (set.has(d)) throw Error('Duplicate');
    set.set(d, +count);
  }
  const output: XMap = {};
  const first = new Set<number>();
  for (const [name, items] of sets) {
    const keys = Array.from(items.keys()).sort((a, b) => a - b);
    if (keys.length !== 7 || keys[6] - keys[0] !== 6 * day * 1000) throw Error('Incomplete');
    first.add(keys[0]);
    output[name] = { start: iso(keys[0] / 1000), days: keys.map((d) => items.get(d)!) };
  }
  if (first.size !== 1) throw Error('Mixed periods');
  return output;
}
export function fromGH(items: any[], at: number): Project[] {
  return items.flatMap((r) =>
    !valid(r.full_name) || !r.id || r.fork || r.archived
      ? []
      : [
          {
            uid: r.id,
            name: r.full_name,
            tags: topics.filter((t) => r.topics?.includes(t)),
            language: r.language || '',
            avatar: Number(r.owner.id),
            created: r.created_at.slice(0, 10),
            pushed: r.pushed_at?.slice(0, 10) || '',
            description: (r.description || '').slice(0, 260),
            license: r.license?.spdx_id || '',
            history: [[at, r.stargazers_count, r.forks_count] as Point],
            hn: [],
          },
        ],
  );
}
export const read = <T>(key: string, fallback: T): T => {
  try {
    return JSON.parse(localStorage.getItem('wr3:' + key) || 'null') ?? fallback;
  } catch {
    return fallback;
  }
};
export function save(key: string, v: unknown) {
  try {
    localStorage.setItem('wr3:' + key, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}
// A saved project is a browser-local baseline. Only public counters are requested on refresh.
export async function localDB(kind: 'get' | 'set', items?: Project[]): Promise<Project[]> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('wealthior-radar', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('lists');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result,
        tx = db.transaction('lists', kind === 'get' ? 'readonly' : 'readwrite'),
        st = tx.objectStore('lists');
      const op = kind === 'get' ? st.get('watch') : st.put(items, 'watch');
      tx.oncomplete = () => {
        db.close();
        resolve(kind === 'get' ? op.result || [] : items || []);
      };
      tx.onabort = () => reject(tx.error);
    };
  });
}
export function download(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export function asCSV(rows: Row[], data: XMap) {
  const escaped = (s: unknown) =>
    '"' +
    String(s ?? '')
      .replace(/^([@=+\-\t\r])(?=[^\d]|$)/, "'$1")
      .replaceAll('"', '""') +
    '"';
  return [
    'repo,stamp_utc,stars,forks,baseline_utc,net_stars,net_forks,x_start_utc,x_7d_posts,hn_link_stories',
    ...rows.map((r) =>
      [
        r.name,
        new Date(r.now * 1000).toISOString(),
        r.stars,
        r.forks,
        r.base ? new Date(r.base[0] * 1000).toISOString() : '',
        r.delta,
        r.forkDelta,
        data[r.name]?.start,
        r.posts,
        r.hn.length,
      ]
        .map(escaped)
        .join(','),
    ),
  ].join('\r\n');
}
