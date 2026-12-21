const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs');
const src = import('../src/data.ts');
test('validate bundled feed, first snapshot has no delta, 24-hour window respects tolerance', async () => {
  const { checkedFeed, measure, baseline, day } = await src;
  const feed = checkedFeed(JSON.parse(fs.readFileSync('./public/feed.json', 'utf8')));
  const one = { ...feed.rows[0], history: [[1, 100, 3]] };
  assert.equal(measure(one, 0).delta, null);
  const two = {
    ...one,
    history: [
      [1, 100, 3],
      [day + 1, 96, 4],
    ],
  };
  assert.equal(measure(two, 1).delta, -4);
  assert.equal(measure(two, 1).forkDelta, 1);
  assert.equal(measure(two, 1).percent, -4);
  assert.equal(measure(two, 7).delta, null);
  assert.equal(
    baseline(
      [
        [1, 10, 2],
        [day + 14402, 13, 3],
      ],
      1,
    ),
    null,
  );
  assert.throws(() => checkedFeed({ ...feed, rows: [feed.rows[0], feed.rows[0]] }));
});
test('X imports fail closed on incomplete, duplicate, future or non-numeric rows', async () => {
  const { parseX, measure } = await src;
  const project = JSON.parse(fs.readFileSync('./public/feed.json', 'utf8')).rows[0];
  const t = 'repo,date,posts\n',
    lines = Array.from({ length: 7 }, (_, i) => project.name + ',2026-01-0' + (i + 1) + ',' + i);
  const csv = t + lines.join('\n'),
    day = Date.parse('2026-01-08');
  assert.equal(measure(project, 0, parseX(csv, [project], day)).posts, 21);
  for (const bad of [
    csv.replace(',0\n', ',NaN\n'),
    csv.replace('-02', '-01'),
    csv.replace('-07', '-09'),
    t + lines.slice(2).join('\n'),
    csv.replace(project.name, 'another/other'),
  ])
    assert.throws(() => parseX(bad, [project], day));
  assert.throws(() => parseX(csv, [project], day - 1));
});
test('link search is a normal X web URL, never an API request', async () => {
  const { xsearch } = await src;
  const url = new URL(xsearch({ name: 'a/b' }));
  assert.equal(url.origin, 'https://x.com');
  assert.equal(url.pathname, '/search');
  assert.ok(url.searchParams.get('q').includes('github.com/a/b'));
});
test('no private fields in CSV export or script fetches to X in main app', async () => {
  const { asCSV, measure } = await src;
  const project = JSON.parse(fs.readFileSync('./public/feed.json', 'utf8')).rows[0];
  assert.ok(
    !asCSV([measure({ ...project, description: 'SECRET SAMPLE' }, 0)], {}).includes('SECRET SAMPLE'),
  );
  for (const file of fs.readdirSync('src').filter((f) => f.includes('.ts')))
    assert.doesNotMatch(
      fs.readFileSync('src/' + file, 'utf8'),
      /https:\/\/api\.x\.com|authorization\s*:/i,
    );
});
