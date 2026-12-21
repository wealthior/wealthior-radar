const test = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  vm = require('node:vm');
const path = require('node:path'),
  D = require('../public/classic/logic.js'),
  C = require('../public/classic/core.js');
const load = (k, expr) =>
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public/classic/' + k + '.js'), 'utf8') + '\n' + expr);
const snap = load('current', 'CURRENT'),
  sample = D.score(snap),
  template = load('collector', 'X_SCRIPT');
test('sample has 6 x 20 raw hits, unique unresolved duplicates never reach the map', () => {
  const ids = new Set(sample.rows.map((r) => r.uid));
  assert.equal(ids.size, snap.rows.length);
  assert.equal(sample.rows.length, ids.size);
  const tags = sample.rows.flatMap((p) => p.tags);
  assert.equal(tags.length, 120);
  assert.equal(new Set(tags).size, 6);
  for (const tag of new Set(tags)) assert.equal(tags.filter((x) => x === tag).length, 20);
  for (const p of sample.rows) {
    assert.ok(C.validName(p.id));
    assert.ok(Number.isSafeInteger(p.uid));
    assert.ok(p.days >= 3 && p.days <= 90);
    assert.ok(p.stars >= 20);
    assert.equal(p.ratio, (p.forks * 100) / p.stars);
  }
});
test('release finding is reproducible from the frozen inputs', () => {
  if (snap.asOf !== '2026-12-19') return;
  assert.equal(sample.rows.length, 100);
  const a = sample.rows.find((p) => p.id === 'walidboulanouar/freefall'),
    b = D.match(sample.rows, a);
  assert.equal(b.id, 'wrong-nebula/sculta');
  assert.equal(b.stars - a.stars, 111);
  assert.equal(a.days, 4);
  assert.equal(b.days, 17);
  assert.equal((a.pace / b.pace).toFixed(2), '4.24');
  assert.equal(sample.mx.toFixed(2), '82.74');
  assert.equal(sample.my.toFixed(2), '9.27');
});
test('zero counts stay low, missing projects are not zero filled', () => {
  const id = sample.rows[0].id,
    empty = D.score(snap, {});
  assert.equal(empty.rows.length, 0);
  const r = D.score(snap, { [id]: 0 });
  assert.equal(r.rows.length, 1);
  assert.equal(r.rows[0].group, 3);
  assert.equal(r.my, 0);
  assert.equal(D.median([5, 1, 4, 2]), 3);
});
test('seven complete UTC dates, no duplicates, no earlier or future days', () => {
  const id = snap.rows[0].id,
    header = 'repo,date,posts\n',
    lines = Array.from({ length: 7 }, (_, i) => [id, C.date(snap.asOf, i - 7), i].join(','));
  assert.equal(D.counts(header + lines.join('\n'), snap, C)[id], 21);
  for (const extra of [
    [...lines, lines[0]],
    lines.slice(1),
    [...lines, id + ',' + snap.asOf + ',0'],
    [...lines, id + ',' + C.date(snap.asOf, -8) + ',0'],
  ])
    assert.throws(() => D.counts(header + extra.join('\n'), snap, C));
});
test('optional script plans one 7 day request per project without any HTTP call', () => {
  const ids = sample.rows.slice(0, 12).map((p) => p.id);
  const text = D.script(ids, snap, C, template);
  const out = require('node:child_process').execFileSync('python3', ['-B', '-', '--plan'], {
    encoding: 'utf8',
    input: text,
  });
  assert.ok(out.includes('von 12'));
  assert.ok(out.includes(C.date(snap.asOf, -7)));
  assert.ok(out.includes(snap.asOf));
  for (const bad of [[], [...ids, 'abc/def'], ['hello/..'], [ids[0], ids[0]], ['"x"/a']])
    assert.throws(() => D.script(bad, snap, C, template));
});
test('watchlist prevents accidental tracking of another project under a reused name', () => {
  const a = sample.rows[0],
    api = { id: a.uid, full_name: a.id, stargazers_count: a.stars - 10, forks_count: a.forks + 5 };
  assert.equal(D.check(a, api, snap.asOf).stars - a.stars, -10);
  assert.throws(() => D.check(a, { ...api, id: 3 }, snap.asOf));
  assert.throws(() => D.check(a, { ...api, forks_count: -1 }, snap.asOf));
});
test('public search validates identity, age and number of stars', () => {
  const item = {
    id: 1,
    full_name: 'test/repo',
    created_at: C.date(snap.asOf, -3),
    stargazers_count: 20,
    forks_count: 0,
  };
  assert.equal(D.fromApi([item, item], snap.asOf, C).length, 1);
  for (const invalid of [
    { full_name: '../..' },
    { fork: true },
    { archived: true },
    { created_at: snap.asOf },
    { stargazers_count: 19 },
  ]) {
    assert.equal(D.fromApi([{ ...item, ...invalid }], snap.asOf, C).length, 0);
  }
});

test('different rankings keep the input intact and identify overlapping repositories', () => {
  const before = sample.rows.map((p) => p.id),
    out = D.ranks(sample.rows);
  if (snap.asOf === '2026-12-19') {
    assert.equal(out.overlap, 7);
    assert.equal(out.left[5].id, out.right[0].id);
  }
  assert.equal(D.ranks(sample.rows.slice(0, 3)).overlap, 3);
  assert.deepEqual(
    sample.rows.map((p) => p.id),
    before,
  );
});
