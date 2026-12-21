'use strict';
let zoom = 1,
  panX = 0,
  panY = 0,
  plot = [],
  highlight = '',
  plotBox,
  raf = 0,
  sweep = -0.51,
  lastDay = 111;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
function canvas(el) {
  const width = el.clientWidth,
    height = el.clientHeight,
    dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.round(width * dpr),
    h = Math.round(height * dpr);
  if (el.width !== w || el.height !== h) {
    el.width = w;
    el.height = h;
  }
  const ctx = el.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return { ctx, width, height };
}
function resetPlot() {
  zoom = 1;
  panX = panY = 0;
}
function drawRadar(active) {
  const box = $('stage'),
    W = box.clientWidth,
    H = box.clientHeight;
  if (!W || !H) return;
  const w = W - 45,
    h = H - 71,
    left = 30,
    top = 24,
    mobile = W < 530;
  panX = C.clamp(panX, (-(zoom - 1) * w) / 2, ((zoom - 1) * w) / 2);
  panY = C.clamp(panY, (-(zoom - 1) * h) / 2, ((zoom - 1) * h) / 2);
  const cx = left + w / 2 + panX,
    cy = top + h / 2 + panY;
  const before = new Map(plot.map((b) => [b.p.id, b]));
  const moving = timer && !reduce.matches && lastDay !== day && Math.abs(lastDay - day) === 1;
  lastDay = day;
  const startAngle = sweep;
  const target = -0.51 + (2 * Math.PI * (day - 111)) / 34;
  cancelAnimationFrame(raf);
  plotBox = { W, H, cx, cy, w, h };
  box.classList.toggle('zoom', zoom > 1);
  $('minus').disabled = zoom <= 1;
  $('plus').disabled = zoom >= 3;
  $('resetZoom').hidden = zoom === 1;
  const threshold = (mode === 'x' ? 1 : 5) * days;
  plot = active
    .map((p) => {
      const v = mode === 'x' ? p.posts : p.volume;
      const y = cy - 0.456 * h * zoom * Math.tanh(Math.log2((v + 1) / (threshold + 1)) * 0.313);
      const x = cx + 0.445 * w * zoom * Math.tanh(p.momentum * 0.78);
      const r =
        (mobile ? 0.81 : 1) * (3.05 + Math.min(8, Math.log2(1 + p.volume) * 0.63)) * Math.sqrt(zoom);
      return { x, y, r, p, col: colors[p.group] };
    })
    .filter((b) => b.x > 15 && b.x < W - 4 && b.y > 9 && b.y < H - 19)
    .sort((a, b) => b.r - a.r);
  const reserved = [
    { x: 0, y: 0, w: 135, h: 30 },
    { x: W - 133, y: 0, w: 133, h: 30 },
    { x: 0, y: H - 58, w: 140, h: 58 },
    { x: W - 130, y: H - 58, w: 130, h: 58 },
  ];
  // Labels are placed in free areas only. Dots always retain the measured coordinates.
  const overlaps = (a, b) => a.x + a.w > b.x && a.y + a.h > b.y && a.x < b.x + b.w && a.y < b.y + b.h;
  const ctx = $('radar').getContext('2d');
  ctx.font = (mobile ? 12 : 13) + 'px Inter';
  let placed = 0;
  const priority = [...plot].sort(
    (a, b) =>
      b.r + Math.min(3, Math.abs(b.p.momentum) * 1.3) - a.r - Math.min(3, Math.abs(a.p.momentum) * 1.3),
  );
  const candidates = [
    ...new Set(
      [0, 1, 2, 3].flatMap((k) => priority.filter((b) => b.p.group === k).slice(0, 2)).concat(priority),
    ),
  ];
  for (const b of candidates) {
    if (placed >= (W < 460 ? 5 : W < 700 ? 8 : 12)) break;
    const name = b.p.name;
    if (name.length > 20) continue;
    const width = Math.ceil(ctx.measureText(name).width) + 6,
      n = b.r + 7;
    if (width > 150) continue;
    const pos = [
      [n, -10],
      [-width - n, -10],
      [-width / 2, -n - 20],
      [-width / 2, n],
    ];
    if (b.x > W * 0.73) pos.reverse();
    for (const [dx, dy] of pos) {
      const rect = { x: b.x + dx - 2, y: b.y + dy - 2, w: width + 3, h: 24 };
      if (
        rect.x < 20 ||
        rect.x + rect.w >= W - 4 ||
        rect.y < 12 ||
        rect.y + 24 > H - 25 ||
        reserved.some((other) => overlaps(other, rect))
      )
        continue;
      if (
        plot.some(
          (o) =>
            o !== b &&
            overlaps(rect, { x: o.x - o.r - 1, y: o.y - o.r - 1, w: o.r * 2 + 2, h: o.r * 2 + 2 }),
        )
      )
        continue;
      b.label = [dx, dy];
      reserved.push(rect);
      placed++;
      break;
    }
  }
  const frag = document.createDocumentFragment();
  for (const b of [...plot].reverse()) {
    const el = document.createElement('button'),
      s = Math.max(15, b.r * 2 + 4);
    el.className = 'bubble';
    el.dataset.id = b.p.id;
    el.dataset.act = 'project';
    el.style.cssText = 'left:' + b.x + 'px;top:' + b.y + 'px;width:' + s + 'px;height:' + s + 'px';
    el.setAttribute('aria-label', b.p.name + ' · ' + nd(b.p.volume) + ' Stars · ' + pct(b.p));
    if (b.label)
      el.innerHTML =
        '<span style="left:' +
        (s / 2 + b.label[0]) +
        'px;top:' +
        (s / 2 + b.label[1]) +
        'px">' +
        esc(b.p.name) +
        '</span>';
    if (moving && before.has(b.p.id)) {
      const from = before.get(b.p.id);
      el.animate(
        [
          { left: from.x + 'px', top: from.y + 'px' },
          { left: b.x + 'px', top: b.y + 'px' },
        ],
        { duration: 290, easing: 'ease-out' },
      );
      b.from = from;
    }
    frag.appendChild(el);
  }
  $('dots').replaceChildren(frag);
  if (!moving) {
    sweep = timer && !reduce.matches ? target : -0.51;
    paint();
    return;
  }
  const startTime = performance.now();
  function frame(time) {
    const ratio = C.clamp((time - startTime) / 290, 0, 1);
    sweep = startAngle + ratio * (target - startAngle);
    paint(1 - (1 - ratio) ** 2);
    if (ratio < 1) raf = requestAnimationFrame(frame);
    else for (const b of plot) delete b.from;
  }
  raf = requestAnimationFrame(frame);
}
function paint(progress = 1) {
  if (!plotBox) return;
  const { ctx: c } = canvas($('radar')),
    { W, H, cx, cy, w, h } = plotBox;
  const circle = (x, y, r) => {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
  };
  const line = (x, y, x2, y2) => {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x2, y2);
    c.stroke();
  };
  c.save();
  c.beginPath();
  c.rect(18, 0, W - 22, H - 23);
  c.clip();
  const radius = Math.min(w * 0.525, h * 0.79) * zoom;
  let back = c.createRadialGradient(cx, cy, 0, cx, cy, radius * 1.5);
  back.addColorStop(0, '#102a2d');
  back.addColorStop(0.68, '#10202b77');
  back.addColorStop(1, '#09142100');
  c.fillStyle = back;
  c.fillRect(0, 0, W, H);
  const gap = W < 570 ? 24 : 32;
  c.fillStyle = '#a7bcd32e';
  for (let x = cx % gap; x < W; x += gap)
    for (let y = cy % gap; y < H; y += gap) c.fillRect(x, y, 1.35, 1.35);
  c.lineWidth = 0.8;
  for (let i = 1; i <= 8; i++) {
    c.strokeStyle = i <= 4 ? '#68bdb92a' : '#68bdb918';
    circle(cx, cy, (radius * i) / 4);
    c.stroke();
  }
  // A narrow, low-contrast sweep follows playback, it is not a live polling indicator.
  const angle = sweep;
  if (c.createConicGradient) {
    const g = c.createConicGradient(angle, cx, cy);
    g.addColorStop(0, '#45efb900');
    g.addColorStop(0.86, '#45efb900');
    g.addColorStop(1, '#45efb926');
    c.fillStyle = g;
    circle(cx, cy, radius);
    c.fill();
    c.strokeStyle = '#57edbb73';
    line(cx, cy, cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
  }
  c.setLineDash([4, 5]);
  c.lineWidth = 1;
  c.strokeStyle = '#91aabd66';
  line(cx, 2, cx, H - 23);
  line(19, cy, W - 3, cy);
  c.setLineDash([]);
  circle(cx, cy, 2.6);
  c.fillStyle = '#b1efe0';
  c.fill();
  for (const b of [...plot].reverse()) {
    const { r, col, p } = b;
    const x = b.from ? b.from.x + (b.x - b.from.x) * progress : b.x;
    const y = b.from ? b.from.y + (b.y - b.from.y) * progress : b.y;
    const hi = highlight === p.id;
    c.globalAlpha = highlight && !hi ? 0.37 : 1;
    const halo = c.createRadialGradient(x, y, 0, x, y, r * 2.5);
    halo.addColorStop(0, col + '64');
    halo.addColorStop(1, col + '00');
    c.fillStyle = halo;
    circle(x, y, 2.5 * r);
    c.fill();
    const grad = c.createRadialGradient(x - r * 0.33, y - r * 0.42, 0, x, y, r);
    grad.addColorStop(0, col);
    grad.addColorStop(0.55, col + 'ce');
    grad.addColorStop(1, col + '68');
    circle(x, y, r);
    c.fillStyle = grad;
    c.fill();
    c.strokeStyle = col;
    c.lineWidth = hi ? 2 : 1;
    c.stroke();
    if (hi || p.id === plot[0]?.p.id || p.id === topId) {
      c.lineWidth = hi ? 1.6 : 1;
      c.strokeStyle = hi ? '#fff' : col + '97';
      circle(x, y, r + 4);
      c.stroke();
      c.strokeStyle = col + '52';
      circle(x, y, r + 8);
      c.stroke();
    }
  }
  c.restore();
}
let topId = '';
function drawTimeline() {
  const { ctx: c, width: w, height: h } = canvas($('hist')),
    m = +$('range').min,
    n = 112 - m;
  const base = ds.rows.filter(
    (p) =>
      (topic === 'all' || p.tags.includes(topic)) && (tab !== 'mark' || saved.has(p.id)) && matches(p, q),
  );
  const vals = Array.from({ length: n }, (_, j) => C.sum(base.map((p) => p.gh[m + j])));
  const hi = Math.max(...vals, 1),
    fill = (day - m) / (n - 1),
    x = 5 + fill * (w - 10),
    step = (w - 10) / (n - 1);
  vals.forEach((v, j) => {
    const bh = v ? 5 + Math.pow(v / hi, 0.53) * (h - 8) : 2;
    c.fillStyle = j + m <= day ? '#4bcfa9' : '#37434f';
    const bw = Math.min(6, step * 0.62);
    c.fillRect(5 + step * j - bw / 2, h - bh - 1, bw, bh);
  });
  c.fillStyle = '#a3ffdf';
  c.beginPath();
  c.roundRect(x - 3.5, 0, 7, h, 3);
  c.fill();
  let markers = w < 260 ? 3 : w < 420 ? 4 : 6;
  $('dates').innerHTML = Array.from(
    { length: markers },
    (_, i) => '<span>' + pretty(m + Math.round(((n - 1) * i) / (markers - 1))) + '</span>',
  ).join('');
}
function tip(id, el) {
  const p = filtered.find((p) => p.id === id);
  if (!p) return;
  highlight = id;
  paint();
  for (const item of document.querySelectorAll('.mover'))
    item.classList.toggle('hl', item.dataset.id === id);
  const f = $('float'),
    r = el.getBoundingClientRect();
  f.innerHTML =
    who(p) +
    '<div class="line"><span class="muted">GitHub · ' +
    period() +
    '</span><strong>' +
    nd(p.volume) +
    ' ★</strong></div><div class="line"><span class="muted">' +
    t('Wachstum', 'Growth') +
    '</span><strong class="' +
    colorRate(p) +
    '">' +
    pct(p) +
    '</strong></div><div class="line"><span class="muted">X-Posts</span><strong>' +
    (p.posts === null ? 'N/A' : nd(p.posts)) +
    '</strong></div><div class="line">' +
    pill(p) +
    '</div>';
  f.hidden = false;
  f.style.left =
    C.clamp(
      el.classList.contains('mover') || r.right + 267 > innerWidth ? r.left - 260 : r.right + 12,
      6,
      innerWidth - 251,
    ) + 'px';
  f.style.top = C.clamp(r.top - 45, 6, innerHeight - f.offsetHeight - 6) + 'px';
}
function noTip() {
  if (!highlight) return;
  highlight = '';
  $('float').hidden = true;
  document.querySelectorAll('.mover.hl').forEach((v) => v.classList.remove('hl'));
  paint();
}
for (const [ev, fn] of [
  ['pointerover', true],
  ['pointerout', false],
  ['focusin', true],
  ['focusout', false],
])
  document.addEventListener(ev, (e) => {
    const el = e.target.closest('.mover,.bubble');
    if (!el || el.contains(e.relatedTarget) || e.pointerType === 'touch' || timer) return;
    if (fn) tip(el.dataset.id, el);
    else noTip();
  });
let drag = null;
$('stage').addEventListener('pointerdown', (e) => {
  if (zoom <= 1 || e.target.closest('button')) return;
  drag = [e.clientX, e.clientY, panX, panY];
  $('stage').setPointerCapture(e.pointerId);
});
$('stage').addEventListener('pointermove', (e) => {
  if (!drag) return;
  panX = drag[2] + e.clientX - drag[0];
  panY = drag[3] + e.clientY - drag[1];
  drawRadar(filtered.filter((p) => !p.empty));
});
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
  $('stage').addEventListener(ev, () => {
    drag = null;
  });
new ResizeObserver(() => {
  drawRadar(filtered.filter((p) => !p.empty));
  drawTimeline();
}).observe($('stage'));
