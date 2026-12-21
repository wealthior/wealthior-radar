import { Row, date, num, signed, repo, iso } from './data';
export function shareText(a: Row, b: Row | undefined, de = false) {
  const line = (p: Row) =>
    p.name +
    ' · ' +
    num(p.stars, de) +
    ' Stars' +
    (p.base
      ? ' (' + signed(p.delta!, de) + (de ? ' seit ' : ' since ') + date(p.base[0], de) + ' UTC)'
      : '');
  return [line(a), ...(b ? [line(b)] : []), '', 'Wealthior Radar · GitHub · ' + iso(a.now) + ' UTC'].join(
    '\n',
  );
}
export function draw(
  canvas: HTMLCanvasElement,
  a: Row,
  b: Row | undefined,
  de: boolean,
  portrait: boolean,
) {
  const w = (canvas.width = portrait ? 1200 : 1600),
    h = (canvas.height = portrait ? 1500 : 900);
  const g = canvas.getContext('2d')!,
    pad = 82,
    ink = '#f3f7fc',
    pale = '#acbbca',
    mint = '#55edba',
    violet = '#b69cff';
  const txt = (
    v: string,
    x: number,
    y: number,
    size: number,
    color = ink,
    limit = w - pad - x,
    bold = true,
    right = false,
  ) => {
    g.fillStyle = color;
    g.textAlign = right ? 'right' : 'left';
    do {
      g.font = (bold ? '700 ' : '400 ') + size + 'px ' + (bold ? 'Grotesk' : 'Inter') + ', sans-serif';
      size--;
    } while (g.measureText(v).width > limit && size > 19);
    g.fillText(v, x, y, limit);
  };
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(x, y, w, h, Math.min(5, w / 2));
    g.fill();
  };
  rect(0, 0, w, h, '#0b1017');
  g.strokeStyle = '#285147';
  g.lineWidth = 1;
  for (let i = 1; i < 9; i++) {
    g.beginPath();
    g.arc(w - 97, 60, i * 74, 0, Math.PI * 2);
    g.stroke();
  }
  g.save();
  g.translate(pad, 53);
  g.scale(1.35, 1.35);
  g.fillStyle = mint;
  g.fill(new Path2D('M1 3h8l6 16 6-16h8L19 29h-8zm22 18 4-10 3 8 6-16h8L34 29h-8z'));
  g.restore();
  txt('Wealthior Radar', pad + 80, 87, 37);
  txt('GITHUB   /   ' + iso(a.now), w - pad, 84, 27, mint, 480, false, true);
  const delta = !!(
    a.base &&
    (!b || (b.base && Math.abs(a.base[0] - b.base[0]) < 3600 && Math.abs(a.now - b.now) < 3600))
  );
  const val = (p: Row) => (delta ? p.delta! : p.stars);
  const s = (p: Row) => (delta ? signed(val(p), de) : num(val(p), de));
  const sub = delta
    ? iso(a.base![0]) + '  →  ' + iso(a.now) + ' UTC'
    : de
      ? 'Öffentliche Repositories'
      : 'Public repositories';
  txt(
    b
      ? delta
        ? de
          ? 'Nettoveränderung der Stars'
          : 'GitHub stars gained, net'
        : de
          ? 'Stars im Vergleich'
          : 'GitHub stars compared'
      : a.name,
    pad,
    portrait ? 285 : 224,
    portrait ? 92 : 83,
  );
  txt(sub, pad, portrait ? 365 : 299, portrait ? 40 : 34, pale, undefined, false);
  if (b) {
    const max = Math.max(Math.abs(val(a)), Math.abs(val(b)), 1);
    for (const [i, p] of [a, b].entries()) {
      const color = i ? violet : mint,
        top = portrait ? 540 + i * 369 : 412 + i * 195;
      txt(p.name, pad, top, portrait ? 56 : 46, ink, w - pad * 2 - (portrait ? 0 : 415));
      txt(s(p), w - pad, top + (portrait ? 109 : 0), portrait ? 87 : 68, color, 540, true, true);
      const wide = w - pad * 2;
      rect(pad, top + (portrait ? 155 : 48), wide, 35, '#243140');
      if (val(p))
        rect(
          pad,
          top + (portrait ? 155 : 48),
          (wide * Math.abs(val(p))) / max,
          35,
          val(p) < 0 ? '#f18c96' : color,
        );
      txt(
        num(p.stars, de) + ' Stars  ·  ' + num(p.forks, de) + ' Forks',
        pad,
        top + (portrait ? 110 : 130),
        portrait ? 34 : 27,
        pale,
        portrait ? 555 : 850,
        false,
      );
    }
  } else {
    txt(s(a), pad, portrait ? 710 : 557, portrait ? 236 : 210, mint);
    txt(
      delta ? (de ? 'Stars netto' : 'Net new stars') : 'GitHub stars',
      pad,
      portrait ? 825 : 643,
      portrait ? 77 : 57,
    );
    txt(
      num(a.stars, de) + ' Stars   ·   ' + num(a.forks, de) + ' Forks',
      pad,
      portrait ? 1040 : 737,
      portrait ? 43 : 36,
      pale,
      undefined,
      false,
    );
    if (a.posts != null)
      txt(
        num(a.posts, de) + (de ? ' verlinkende X-Posts in 7 Tagen' : ' X posts with links in 7 days'),
        pad,
        portrait ? 1140 : 784,
        portrait ? 43 : 30,
        violet,
      );
  }
  rect(pad, h - 100, w - pad * 2, 2, '#273745');
  txt('Wealthior Labs', pad, h - 42, 30);
  txt('Source   /   GitHub API', w - pad, h - 42, 26, pale, 550, false, true);
}
