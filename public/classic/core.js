/* All calculations are deterministic, relative to a UTC cut-off. */
'use strict';
const RadarCore = (() => {
  const DAY = 86400000,
    LEN = 112;
  const sum = (arr) => arr.reduce((n, x) => n + x, 0);
  const date = (start, i) => new Date(Date.parse(start) + DAY * i).toISOString().slice(0, 10);
  const minIndex = (d) => d + Math.min(7, d) - 1;
  const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
  const validName = (n) =>
    /^[a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_.-]{1,100}$/i.test(n) && !['.', '..'].includes(n.split('/')[1]);
  const metric = (p, day, d, x) => {
    if (day < minIndex(d) || day >= LEN) throw new RangeError('Invalid cut-off');
    const start = day + 1 - d,
      count = Math.min(d, start);
    const recent = p.gh.slice(start, day + 1),
      volume = sum(recent);
    const prev = sum(p.gh.slice(start - count, start)),
      expected = (prev * d) / count;
    const rate = expected > 0 ? (volume / expected - 1) * 100 : volume ? null : 0;
    const signal = x?.[p.id]?.slice(start, day + 1);
    const posts = signal?.length === d && signal.every(Number.isSafeInteger) ? sum(signal) : null;
    // Log ratio stabilised with one event on each side. The textual rate is unadjusted.
    const momentum = Math.log2((volume + 1) / (expected + 1));
    return {
      ...p,
      volume,
      expected,
      count,
      prev,
      rate,
      posts,
      momentum,
      recent,
      day,
      d,
      owner: p.id.split('/')[0],
      name: p.id.split('/')[1],
    };
  };
  function score(dataset, day, d, signals, mode) {
    const list = dataset.rows.map((p) => metric(p, day, d, signals));
    const xmode = mode === 'x';
    // One fixed cut per source across every topic, so filtering doesn't reclassify a project.
    const cut = xmode ? d : 5 * d;
    for (const p of list) {
      const high = (xmode ? p.posts : p.volume) >= cut;
      p.group = xmode && p.posts === null ? -1 : p.momentum > 0 ? (high ? 1 : 3) : high ? 0 : 2;
      p.empty = !(p.volume + p.prev + (xmode ? p.posts : 0));
    }
    return list;
  }
  function parseCSV(text, ds) {
    let rows = text
      .trim()
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/);
    if (rows.shift()?.trim() !== 'repo,date,posts' || rows.length > 11200 || !rows.length)
      throw Error('CSV');
    const keys = new Set(ds.rows.map((p) => p.id)),
      out = Object.create(null);
    for (const line of rows) {
      const a = line.split(','),
        [id, dsDay, n] = a,
        idx = (Date.parse(dsDay) - Date.parse(ds.start)) / DAY;
      if (
        a.length !== 3 ||
        !keys.has(id) ||
        !/^\d{4}-\d\d-\d\d$/.test(dsDay) ||
        !Number.isInteger(idx) ||
        idx < 0 ||
        idx >= 112 ||
        date(ds.start, idx) !== dsDay ||
        !/^\d{1,10}$/.test(n)
      )
        throw Error('Invalid row');
      out[id] ??= Array(LEN).fill(null);
      if (out[id][idx] !== null) throw Error('Duplicate');
      out[id][idx] = Number(n);
    }
    return out;
  }
  function validateDataset(ds) {
    if (
      ds?.kind !== 'github' ||
      typeof ds.query !== 'string' ||
      ds.query.length > 100 ||
      !Array.isArray(ds.rows) ||
      !ds.rows.length ||
      ds.rows.length > 100 ||
      !/^\d{4}-\d\d-\d\d$/.test(ds.start) ||
      date(ds.start, 0) !== ds.start
    )
      throw Error('Invalid data');
    const seen = new Set();
    for (const p of ds.rows) {
      if (
        typeof p.id !== 'string' ||
        !validName(p.id) ||
        seen.has(p.id.toLowerCase()) ||
        !Array.isArray(p.gh) ||
        p.gh.length !== LEN ||
        p.gh.some((n) => !Number.isSafeInteger(n) || n < 0 || n > 10000000)
      )
        throw Error('Invalid repo');
      seen.add(p.id.toLowerCase());
    }
    return {
      kind: ds.kind,
      query: ds.query,
      start: ds.start,
      rows: ds.rows.map((p) => ({ id: p.id, gh: p.gh, tags: ['live'], terms: ds.query })),
    };
  }
  return { DAY, LEN, date, sum, minIndex, clamp, metric, score, parseCSV, validateDataset, validName };
})();
if (typeof module !== 'undefined') module.exports = RadarCore;
