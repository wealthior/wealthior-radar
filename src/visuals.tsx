import React, { useEffect, useState, useRef } from 'react';
import { scaleLinear, scaleSqrt } from 'd3-scale';
import { line } from 'd3-shape';
import { Row, topics, colors, names, num, signed, repo, date, stamp, Point } from './data';
export function Avatar({ p, large = false }: { p: Row; large?: boolean }) {
  const [error, setError] = useState(false);
  return (
    <span className={'avatar' + (large ? ' big' : '')}>
      {error || !p.avatar ? (
        repo(p).slice(0, 2).toUpperCase()
      ) : (
        <img
          loading="lazy"
          onError={() => setError(true)}
          referrerPolicy="no-referrer"
          src={'https://avatars.githubusercontent.com/u/' + p.avatar + '?s=96&v=4'}
          alt=""
        />
      )}
    </span>
  );
}
const TAU = 2 * Math.PI;
export function Radar({
  rows,
  metric,
  focus,
  topic,
  choose,
  hover,
  de,
}: {
  rows: Row[];
  metric: 'delta' | 'percent' | 'stars' | 'points' | 'posts';
  focus?: Row;
  topic: string;
  choose: (r: Row) => void;
  hover: (r?: Row) => void;
  de: boolean;
}) {
  const [width, setWidth] = useState(700),
    parent = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const ob = new ResizeObserver(([item]) => {
      if (item.contentRect.width > 0) setWidth(item.contentRect.width);
    });
    ob.observe(parent.current!);
    return () => ob.disconnect();
  }, []);
  const h = width < 480 ? 340 : 410,
    cx = width / 2,
    cy = h / 2,
    R = Math.min(cx * 0.86, cy * 0.865),
    mobile = width < 620;
  const value = (p: Row) => p[metric] ?? 0;
  const series = rows.filter((p) => p[metric] != null),
    max = Math.max(1, ...series.map(value));
  const radial = (v: number) => R * (0.19 + (0.75 * Math.log1p(v)) / Math.log1p(max));
  const radius = scaleSqrt()
    .domain([0, Math.max(...series.map((r) => r.stars), 1)])
    .range([3.1, 9.4]);
  const single = new Set(series.map((p) => p.tags[0])).size === 1 || !!topic;
  const used: { x: number; y: number; size: number }[] = [];
  const dotList = series
    .slice()
    .sort((a, b) => value(b) - value(a) || a.uid - b.uid)
    .map((p) => {
      const k = Math.max(0, topics.indexOf(topic || p.tags[0])),
        width = single ? TAU : TAU / 6;
      const r = radial(Math.max(0, value(p))),
        size = radius(p.stars) * (mobile ? 0.82 : 1);
      let x = 0,
        y = 0,
        good = 0,
        best = -1;
      for (let n = 0; n < 36; n++) {
        const phi =
          (single ? 0 : k * width) -
          Math.PI / 2 +
          width * (0.06 + 0.88 * ((p.uid * 0.61803398875 + n * 0.381966) % 1));
        const xx = cx + r * Math.cos(phi),
          yy = cy + r * Math.sin(phi);
        const dist = Math.min(...used.map((j) => Math.hypot(xx - j.x, yy - j.y) - j.size - size));
        if (dist > best || n === 0) {
          best = dist;
          x = xx;
          y = yy;
          good = phi;
        }
        if (dist > 2) break;
      }
      used.push({ x, y, size });
      return { p, x, y, good, size, c: colors[k], on: p.uid === focus?.uid };
    });
  const annotations = [...dotList].slice(0, mobile ? 2 : width < 630 ? 4 : 6);
  const areas: { x: number; y: number; side: number }[] = [];
  const pretty = (p: Row) =>
    metric === 'delta'
      ? signed(value(p), de)
      : metric === 'percent'
        ? value(p).toFixed(1) + '%'
        : num(value(p), de);
  const labels = annotations.map(({ x, y, p, c, on }) => {
    const side = x < cx ? -1 : 1,
      bound = mobile ? Math.min(92, width * 0.27) : Math.min(135, width * 0.21),
      left = side < 0 ? 12 : width - bound - 12;
    let yLabel = 0,
      best = 1e9;
    for (let trial = 30; trial < h - 18; trial += 4) {
      if (areas.some((a) => a.side === side && Math.abs(a.y - trial) < 47)) continue;
      if (
        used.some(
          (p) =>
            p.x + p.size + 5 > left &&
            p.x - p.size - 5 < left + bound &&
            Math.abs(p.y - trial) < p.size + 23,
        )
      )
        continue;
      const score = Math.abs(trial - y) + (mobile && trial > 78 && trial < h - 78 ? 40 : 0);
      if (score < best) {
        best = score;
        yLabel = trial;
      }
    }
    if (best === 1e9) return null;
    areas.push({ x: left, y: yLabel, side });
    const anchor = side < 0 ? left + bound : left,
      near = anchor + side * 4;
    const limit = Math.floor((bound - 12) / (mobile ? 6.3 : 7.4)),
      name = repo(p);
    return (
      <g key={'label' + p.uid} className="callout" onClick={() => choose(p)}>
        <path
          d={`M${x} ${y} L${anchor - side * 9} ${yLabel} H${near}`}
          stroke={c}
          strokeOpacity={on ? 0.94 : 0.53}
          fill="none"
        />
        <rect
          x={left}
          y={yLabel - 20}
          width={bound}
          height="40"
          fill="var(--plate)"
          rx="6"
          stroke={on ? c : 'var(--border)'}
        />
        <text
          x={left + 9}
          y={yLabel - 4}
          fill="var(--fg)"
          fontSize={mobile ? 10.5 : 12.4}
          fontWeight="650"
        >
          {name.length > limit ? name.slice(0, limit - 1) + '…' : name}
        </text>
        <text x={left + 9} y={yLabel + 11} fill={c} className="mono" fontSize={mobile ? 11 : 12}>
          {pretty(p)}
        </text>
      </g>
    );
  });
  return (
    <div ref={parent} className="radarArt" onMouseLeave={() => hover()}>
      <svg
        viewBox={`0 0 ${width} ${h}`}
        aria-label={de ? 'Radar nach Thema und Kennzahl' : 'Radar by topic and selected metric'}
        width="100%"
        height={h}
      >
        <defs>
          <pattern id="dotgrid" width="15" height="15" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r=".82" fill="var(--grid)" />
          </pattern>
          <radialGradient id="disc">
            <stop offset="0%" stopColor="var(--mint)" stopOpacity=".08" />
            <stop offset="100%" stopColor="var(--mint)" stopOpacity=".016" />
          </radialGradient>
          <linearGradient id="beam" x1="20%" y1="0%" x2="100%" y2="60%">
            <stop stopColor="var(--mint)" stopOpacity="0" />
            <stop offset="100%" stopColor="var(--mint)" stopOpacity=".23" />
          </linearGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#dotgrid)" opacity=".58" />
        <g transform={`translate(${cx},${cy})`}>
          <circle r={R} fill="url(#disc)" />
          {[0.19, 0.4, 0.6, 0.8, 1].map((r, i) => (
            <circle
              key={r}
              r={R * r}
              fill="none"
              stroke="var(--ring)"
              strokeDasharray={i % 2 ? '2 4' : 'none'}
            />
          ))}
          {Array.from({ length: 120 }, (_, k) => (
            <path
              key={k}
              d={`M0 ${-R - 4}v${k % 5 ? -3 : -8}`}
              transform={'rotate(' + 3 * k + ')'}
              stroke="var(--ring)"
              strokeWidth={k % 5 ? 1 : 1.6}
            />
          ))}
          {colors.map((color, i) => (
            <g key={i} transform={`rotate(${60 * i})`}>
              <path d={'M0 0V-' + R} stroke="var(--ring)" strokeDasharray="3 5" />
              <path
                d={`M0 ${-R} A ${R} ${R} 0 0 1 ${R * 0.866} ${-R / 2}`}
                stroke={single ? colors[Math.max(0, topics.indexOf(topic || series[0]?.tags[0]))] : color}
                fill="none"
                strokeOpacity=".55"
                strokeDasharray={`${R * 1.02} 12`}
              />
            </g>
          ))}
          <g className="sweep" key={topic + metric}>
            <path d={`M0 0L0 ${-R} A ${R} ${R} 0 0 1 ${R * 0.866} ${-R / 2}Z`} fill="url(#beam)" />
            <path d={`M0 0L${R * 0.866} ${-R / 2}`} stroke="var(--mint)" opacity=".57" />
          </g>
          <path d="M-6 0H6M0-6V6" stroke="var(--mint)" strokeWidth="1.5" />
        </g>
        {dotList
          .slice()
          .reverse()
          .map(({ x, y, p, c, on, size }) => (
            <g
              key={p.uid}
              className="signal"
              onMouseEnter={() => hover(p)}
              transform={`translate(${x} ${y})`}
              onClick={() => choose(p)}
            >
              <title>
                {p.name} · {pretty(p)}
              </title>
              <circle r={Math.max(7, size + 2)} fill="transparent" />
              <circle r={size + 2.4} fill={c} opacity=".13" />
              <circle r={size} stroke="var(--plate)" strokeWidth=".8" opacity=".97" fill={c} />
              {on && <circle r={size + 5} fill="none" stroke={c} strokeWidth="1.5" />}
            </g>
          ))}
        {labels}
      </svg>
    </div>
  );
}
export function History({ p, de }: { p: Row; de: boolean }) {
  const points = p.history;
  if (points.length < 2)
    return (
      <p className="muted">
        {de
          ? 'Erste Messung gespeichert. Der nächste Messpunkt macht die Veränderung sichtbar.'
          : 'First reading recorded. Changes appear after the next reading.'}
      </p>
    );
  const xs = scaleLinear().domain([points[0][0], p.now]).range([10, 460]),
    ys = scaleLinear()
      .domain([Math.min(...points.map((n) => n[1])), Math.max(...points.map((n) => n[1]))])
      .range([99, 14]);
  const path = line<Point>()
    .x((d) => xs(d[0]))
    .y((d) => ys(d[1]))(points);
  return (
    <div className="history">
      <div className="between">
        <strong>{de ? 'Star-Verlauf' : 'Star history'}</strong>
        <small>
          {num(points.length, de)} {de ? 'Messpunkte' : 'observations'}
        </small>
      </div>
      <svg viewBox="0 0 470 116">
        {[14, 56, 99].map((y) => (
          <path d={`M10 ${y}H460`} stroke="var(--border)" key={y} />
        ))}
        <path
          d={path || ''}
          stroke="var(--mint)"
          fill="none"
          strokeWidth="2"
          strokeDasharray={points.length < 3 ? '4 4' : 'none'}
        />
        {points.map((v, i) => (
          <circle key={i} cx={xs(v[0])} cy={ys(v[1])} r={points.length > 18 ? 2 : 4} fill="var(--mint)">
            <title>{stamp(v[0], de) + ' · ' + num(v[1], de)}</title>
          </circle>
        ))}
      </svg>
      <div className="between mono">
        <small>
          {date(points[0][0], de)} · {num(points[0][1], de)}
        </small>
        <small>
          {date(p.now, de)} · {num(p.stars, de)}
        </small>
      </div>
    </div>
  );
}
