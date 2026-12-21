const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const C = require('../public/classic/core.js');
const archive = JSON.parse(
  fs
    .readFileSync(__dirname + '/../public/classic/archive.js', 'utf-8')
    .split(';\n')[0]
    .slice('const ARCHIVE='.length),
);
const scira = archive.rows.find((p) => p.id === 'zaidmukaddam/scira');
test('Fixed cohort, complete UTC calendar, pinned total', () => {
  assert.equal(archive.rows.length, 100);
  assert.equal(C.date(archive.start, 111), '2025-05-18');
  assert.equal(C.sum(archive.rows.map((p) => C.sum(p.gh))), 346223);
  assert.equal(
    archive.rows.every((p) => C.validName(p.id) && p.gh.length === 112),
    true,
  );
});
test('Historical GitHub case with two non-overlapping periods', () => {
  const p = C.metric(
    archive.rows.find((p) => p.id === 'bytedance/UI-TARS-desktop'),
    55,
    7,
    {},
  );
  assert.equal(p.volume, 1585);
  assert.equal(p.prev, 85);
  assert.equal(p.posts, null);
});
test('The last observation on the board is reproducible', () => {
  const out = C.metric(scira, 111, 7, {});
  assert.deepEqual([out.volume, out.prev, Math.round(out.rate)], [194, 33, 488]);
});
test('All supported periods avoid lookahead and normalise available history', () => {
  for (const d of [7, 30, 90])
    for (let i = C.minIndex(d); i <= 111; i++) {
      const p = C.metric(scira, i, d, {}),
        clone = structuredClone(scira);
      clone.gh.fill(1e6, i + 1);
      const after = C.metric(clone, i, d, {});
      assert.equal(p.rate, after.rate);
      assert.equal(p.volume, after.volume);
      assert.ok(p.count >= 7);
      assert.equal(p.count, Math.min(d, i + 1 - d));
    }
  assert.throws(() => C.metric(scira, 95, 90, {}));
  assert.equal(C.metric(scira, 111, 90, {}).count, 22);
  assert.equal(C.metric({ ...scira, gh: Array(112).fill(7) }, 111, 90, {}).rate, 0);
});
test('Missing X observation is never a zero or a hidden gem', () => {
  const ds = { ...archive, rows: [scira] };
  const header = 'repo,date,posts\n';
  const lines = Array.from({ length: 7 }, (_, i) => scira.id + ',' + C.date(archive.start, 105 + i) + ',0');
  const score = (lines) => C.score(ds, 111, 7, C.parseCSV(header + lines.join('\n'), ds), 'x')[0];
  assert.equal(score(lines).posts, 0);
  assert.equal(score(lines).group, 3);
  assert.equal(score(lines.slice(1)).group, -1);
  assert.equal(score(lines.map((l) => l.slice(0, -1) + '1')).group, 1);
  assert.throws(() => score([...lines, lines[0]]));
  assert.throws(() => score([lines[0].slice(0, -1) + '-1']));
  assert.throws(() => score(['other/repo,2025-05-18,4']));
  assert.throws(() => score([scira.id + ',2025-02-30,4']));
});
test('The four X quadrants use the same fixed cut', () => {
  for (const rise of [false, true])
    for (const high of [false, true]) {
      const p = { ...scira, gh: Array(112).fill(2) };
      p.gh.fill(rise ? 3 : 1, 105);
      const posts = { [p.id]: Array(112).fill(high ? 1 : 0) };
      assert.equal(C.score({ rows: [p] }, 111, 7, posts, 'x')[0].group, (high ? 0 : 2) + Number(rise));
    }
});
test('Malicious or inconsistent external data is rejected', () => {
  const ds = { ...archive, query: 'agents', kind: 'github', rows: [scira] };
  assert.equal(C.validateDataset(ds).rows[0].id, scira.id);
  for (const overrides of [
    { rows: [scira, scira] },
    { rows: [{ ...scira, gh: [0] }] },
    { rows: [{ ...scira, id: 'evil/..' }] },
    { rows: [{ ...scira, id: 'foo/<script>' }] },
  ])
    assert.throws(() => C.validateDataset({ ...ds, ...overrides }));
});
