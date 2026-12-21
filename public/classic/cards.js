'use strict';
// One renderer for share downloads and the reproducible release figures.
function drawCard(canvas, a, b, day, en = false, tall = false) {
  const W = (canvas.width = tall ? 1200 : 1600),
    H = (canvas.height = tall ? 1500 : 900),
    pad = tall ? 82 : 91;
  const g = canvas.getContext('2d');
  const mint = '#5bf0bd',
    lilac = '#b19aff',
    ink = '#f2f6fc',
    low = '#a9b6c7',
    line = '#283443',
    bg = '#0a0f16';
  const lang = (de, eng) => (en ? eng : de);
  const num = (v, d = 0) =>
    v.toLocaleString(en ? 'en-US' : 'de-CH', { maximumFractionDigits: d, minimumFractionDigits: d });
  const label = (
    value,
    x,
    y,
    size,
    col = ink,
    weight = 400,
    align = 'left',
    limit = W - 2 * pad,
    mono = false,
  ) => {
    g.fillStyle = col;
    g.textAlign = align;
    const family = mono
      ? 'DM, Menlo, monospace'
      : weight === 700
        ? 'Grotesk, Arial, sans-serif'
        : 'Inter, Arial, sans-serif';
    do {
      g.font = weight + ' ' + size + 'px ' + family;
      size--;
    } while (g.measureText(value).width > limit && size > 15);
    g.fillText(value, x, y, limit);
  };
  function rect(x, y, w, h, color, r = 0) {
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  }
  rect(0, 0, W, H, bg);
  const glow = g.createRadialGradient(W * 0.92, -50, 0, W * 0.92, -50, 650);
  glow.addColorStop(0, '#103d36');
  glow.addColorStop(1, bg);
  rect(0, 0, W, H, glow);
  g.save();
  g.translate(W - 66, 55);
  g.strokeStyle = '#88dec628';
  g.lineWidth = 1.5;
  for (let r = 50; r < 600; r += 58) {
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.stroke();
  }
  for (let i = 0; i < 180; i++) {
    g.rotate(Math.PI / 90);
    g.fillStyle = i % 10 ? '#57b49f62' : '#6cd5ba9c';
    g.fillRect(0, 305, 2, i % 10 ? 6 : 16);
  }
  g.restore();
  const top = tall ? 94 : 78;
  g.save();
  g.translate(pad, top - 32);
  g.scale(1.35, 1.35);
  g.fillStyle = mint;
  g.beginPath();
  for (const pts of [
    [
      [1, 3],
      [9, 3],
      [15, 19],
      [21, 3],
      [29, 3],
      [19, 29],
      [11, 29],
    ],
    [
      [23, 21],
      [27, 11],
      [30, 19],
      [36, 3],
      [44, 3],
      [34, 29],
      [26, 29],
    ],
  ]) {
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
  }
  g.fill();
  g.restore();
  label('Wealthior Labs', pad + 74, top, 33, ink, 700);
  label(
    Number.isFinite(a.posts) ? 'GITHUB + X  /  RADAR' : 'GITHUB  /  RADAR',
    W - pad,
    top,
    24,
    mint,
    400,
    'right',
    500,
    true,
  );
  const dt = [...new Set([a, b].filter(Boolean).map((p) => p.asOf || day))].join(' / ');
  const col = W - 2 * pad;
  if (b) {
    const diff = Math.abs(a.stars - b.stars),
      mult = Math.max(a.pace, b.pace) / Math.min(a.pace, b.pace);
    const head =
      diff === 0
        ? lang('Gleich viele Stars.', 'Equal star counts.')
        : num(diff) +
          lang(
            diff === 1 ? ' Star Unterschied.' : ' Stars Unterschied.',
            diff === 1 ? ' star apart.' : ' stars apart.',
          );
    label(head, pad, tall ? 248 : 198, tall ? 91 : 87, ink, 700);
    label(
      num(mult, 2) + '× ' + lang('so viele Stars pro Tag.', 'the stars per day.'),
      pad,
      tall ? 350 : 289,
      tall ? 82 : 82,
      mint,
      700,
    );
    label(
      lang('Durchschnitt seit Erstellung des Repositories', 'Average since repository creation'),
      pad,
      tall ? 423 : 344,
      tall ? 35 : 28,
      low,
    );
    const wide = W - 2 * pad;
    for (const [i, p, color] of [
      [0, a, mint],
      [1, b, lilac],
    ]) {
      const base = tall ? 565 + i * 348 : 449 + i * 171;
      const val = num(p.pace, 1);
      label(p.id, pad, base, tall ? 44 : 38, ink, 700, 'left', wide * (tall ? 0.97 : 0.65));
      label(val, W - pad, base + (tall ? 124 : 8), tall ? 77 : 59, color, 700, 'right', wide * 0.38);
      label(
        num(p.stars) +
          ' Stars  /  ' +
          p.days +
          lang(' Tage', ' days') +
          (Number.isFinite(p.posts)
            ? '  /  ' + num(p.posts) + lang(' X-Links in 7 Tagen', ' X links in 7 days')
            : ''),
        pad,
        base + (tall ? 122 : 50),
        tall ? 31 : 25,
        low,
        400,
        'left',
        wide * 0.58,
        true,
      );
      const y = base + (tall ? 164 : 79);
      rect(pad, y, wide, tall ? 41 : 30, line, 5);
      const width = (wide * p.pace) / Math.max(a.pace, b.pace);
      rect(pad, y, width, tall ? 41 : 30, color, Math.min(5, width / 2));
    }
  } else {
    label(a.id, pad, tall ? 245 : 201, tall ? 73 : 76, ink, 700);
    label(num(a.pace, 1), pad, tall ? 520 : 421, tall ? 202 : 186, mint, 700);
    label(
      lang('Stars pro Tag seit Erstellung', 'Stars per day since creation'),
      pad,
      tall ? 599 : 490,
      tall ? 48 : 42,
      ink,
      700,
    );
    const stats = [
      ['Stars', num(a.stars)],
      ['Forks', num(a.forks)],
      [lang('Tage', 'Days'), a.days],
      Number.isFinite(a.posts)
        ? [lang('X-Links in 7 Tagen', 'X links in 7 days'), num(a.posts)]
        : [lang('Forks je 100 Stars', 'Forks per 100 stars'), num(a.ratio, 2)],
    ];
    for (const [i, [k, v]] of stats.entries()) {
      const x = pad + (tall ? ((i % 2) * col) / 2 : (i * col) / 4),
        y = tall ? 793 + Math.floor(i / 2) * 220 : 620;
      label(k, x, y, tall ? 33 : 26, low);
      label(String(v), x, y + (tall ? 95 : 75), tall ? 78 : 63, ink, 700);
    }
  }
  rect(pad, H - (tall ? 216 : 122), col, 2, line);
  label(
    lang('Star-Bestand ÷ Alter in UTC-Kalendertagen', 'Total stars ÷ age in UTC calendar days'),
    pad,
    H - (tall ? 145 : 69),
    tall ? 32 : 24,
    low,
    400,
    'left',
    tall ? col : col * 0.55,
  );
  label(
    'GitHub REST API   /   ' + dt,
    tall ? pad : W - pad,
    H - (tall ? 78 : 69),
    tall ? 26 : 22,
    low,
    400,
    tall ? 'left' : 'right',
    tall ? col : col * 0.44,
    true,
  );
}
if (typeof module !== 'undefined') module.exports = drawCard;
