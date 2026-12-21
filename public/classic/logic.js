'use strict';
// The reference sample is scored before any of the interactive filters are applied.
const Discovery = (() => {
  const age = (day, created) => (Date.parse(day) - Date.parse(created)) / 86400000;
  function median(ns) {
    const xs = ns.slice().sort((a, b) => a - b);
    return xs.length ? (xs[(xs.length - 1) >> 1] + xs[xs.length >> 1]) / 2 : 0;
  }
  function score(dataset, counts = null) {
    const rows = dataset.rows.flatMap((p) => {
      const days = age(dataset.asOf, p.created);
      if (
        !Number.isInteger(days) ||
        days < 1 ||
        !Number.isSafeInteger(p.stars) ||
        p.stars < 1 ||
        !Number.isSafeInteger(p.forks) ||
        p.forks < 0
      )
        return [];
      const pace = p.stars / days,
        ratio = (100 * p.forks) / p.stars;
      const posts = counts?.[p.id];
      if (counts && (!Number.isSafeInteger(posts) || posts < 0)) return [];
      return [
        { ...p, days, pace, ratio, posts, value: counts ? posts : ratio, name: p.id.split('/')[1] },
      ];
    });
    const mx = median(rows.map((p) => p.pace)),
      my = median(rows.map((p) => p.value));
    for (const p of rows) {
      p.group = (p.value >= my && p.value > 0 ? 0 : 2) + (p.pace >= mx ? 1 : 0);
    }
    return { rows, mx, my };
  }
  function match(rows, a) {
    // Compare the nearest total. Break ties by repository age.
    return rows
      .filter((b) => b.id !== a.id)
      .sort((b, c) => Math.abs(b.stars - a.stars) - Math.abs(c.stars - a.stars) || c.days - b.days)[0];
  }
  function counts(csv, d, C) {
    const values = C.parseCSV(csv, { rows: d.rows, start: C.date(d.asOf, -112) });
    const totals = {};
    for (const [id, days] of Object.entries(values)) {
      if (days.slice(0, 105).some((n) => n !== null) || !days.slice(105).every(Number.isSafeInteger))
        throw Error('incomplete window');
      totals[id] = C.sum(days.slice(105));
    }
    return totals;
  }
  function script(ids, d, C, base) {
    if (
      !ids.length ||
      ids.length > 12 ||
      ids.some((id) => !C.validName(id)) ||
      new Set(ids).size !== ids.length
    )
      throw Error('invalid shortlist');
    const result = base
      .replace('__START__', C.date(d.asOf, -7))
      .replace('__PROJECTS__', JSON.stringify(ids))
      .replace('N=112', 'N=7')
      .replace('BATCH = 28', 'BATCH = 7')
      .replace('4*len(NAMES)', 'len(NAMES)');
    if (!result.includes('N=7\n') || !result.includes('BATCH = 7\n') || result.includes('4*len(NAMES)'))
      throw Error('bad template');
    return result;
  }
  function fromApi(items, day, C) {
    const projects = new Map();
    for (const r of items) {
      const id = r.full_name,
        created = r.created_at?.slice(0, 10),
        days = age(day, created);
      if (
        typeof id !== 'string' ||
        !C.validName(id) ||
        r.archived ||
        r.fork ||
        !(days >= 3 && days <= 90) ||
        !(r.stargazers_count >= 20)
      )
        continue;
      projects.set(id, {
        uid: r.id,
        id,
        created,
        stars: r.stargazers_count,
        forks: r.forks_count,
        lang: r.language || '',
        tags: [],
        terms: (r.topics || []).slice(0, 20),
        desc: (r.description || '').slice(0, 260),
        license: r.license?.spdx_id || '',
      });
    }
    return [...projects.values()];
  }
  function check(p, data, time) {
    if (
      !Number.isSafeInteger(p.uid) ||
      p.uid !== data.id ||
      p.id.toLowerCase() !== data.full_name.toLowerCase() ||
      ![data.stargazers_count, data.forks_count].every((n) => Number.isSafeInteger(n) && n >= 0)
    )
      throw Error('invalid repository');
    return { uid: p.uid, stars: data.stargazers_count, forks: data.forks_count, time };
  }
  function ranks(rows, key = 'stars') {
    const top = (k) =>
      rows
        .slice()
        .sort((a, b) => b[k] - a[k] || a.id.localeCompare(b.id, 'en'))
        .slice(0, 10);
    const left = top(key),
      right = top('pace');
    return { left, right, overlap: left.filter((p) => right.some((t) => t.id === p.id)).length };
  }
  return { ranks, check, score, median, match, counts, script, fromApi };
})();
if (typeof module !== 'undefined') module.exports = Discovery;
