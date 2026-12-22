import { type MeasuredProject, shareBaseline } from '../../domain/metrics';
import type { I18n } from '../../i18n';
import { isoDate } from '../../i18n/format';
import { BRAND_MARK_PATH } from '../ui/icons';

/**
 * Draws the image people download to post a reading: one project, or two
 * side by side. It is a canvas because the result has to be a PNG that looks
 * the same everywhere, independent of the page's theme and width.
 */

export type CardFormat = 'landscape' | 'portrait';

const SIZE: Record<CardFormat, { width: number; height: number }> = {
  landscape: { width: 1600, height: 900 },
  portrait: { width: 1200, height: 1500 },
};

const MARGIN = 82;
const INK = '#f3f7fc';
const PALE = '#acbbca';
const MINT = '#55edba';
const VIOLET = '#b69cff';
const LOSS = '#f18c96';
const BACKGROUND = '#0b1017';
const TRACK = '#243140';
const MIN_FONT_SIZE = 19;

interface TextOptions {
  color?: string;
  maxWidth?: number;
  bold?: boolean;
  alignRight?: boolean;
}

export function drawShareCard(
  canvas: HTMLCanvasElement,
  project: MeasuredProject,
  other: MeasuredProject | undefined,
  format: CardFormat,
  i18n: I18n,
): void {
  const context = canvas.getContext('2d');
  if (!context) return;
  const { width, height } = SIZE[format];
  canvas.width = width;
  canvas.height = height;
  const portrait = format === 'portrait';
  const { m } = i18n;
  const number = i18n.format.number;

  /** Draw one line of text, shrinking the font until it fits. */
  const text = (value: string, x: number, y: number, size: number, options: TextOptions = {}) => {
    const { color = INK, maxWidth = width - MARGIN - x, bold = true, alignRight = false } = options;
    context.fillStyle = color;
    context.textAlign = alignRight ? 'right' : 'left';
    let fontSize = size;
    do {
      context.font = `${bold ? '700' : '400'} ${fontSize}px ${bold ? 'Grotesk' : 'Inter'}, sans-serif`;
      fontSize--;
    } while (context.measureText(value).width > maxWidth && fontSize > MIN_FONT_SIZE);
    context.fillText(value, x, y, maxWidth);
  };
  const bar = (x: number, y: number, barWidth: number, barHeight: number, color: string) => {
    context.fillStyle = color;
    context.beginPath();
    context.roundRect(x, y, barWidth, barHeight, Math.min(5, barWidth / 2));
    context.fill();
  };

  bar(0, 0, width, height, BACKGROUND);
  context.strokeStyle = '#285147';
  context.lineWidth = 1;
  for (let ring = 1; ring < 9; ring++) {
    context.beginPath();
    context.arc(width - 97, 60, ring * 74, 0, Math.PI * 2);
    context.stroke();
  }

  context.save();
  context.translate(MARGIN, 53);
  context.scale(1.35, 1.35);
  context.fillStyle = MINT;
  context.fill(new Path2D(BRAND_MARK_PATH));
  context.restore();
  text('Wealthior Radar', MARGIN + 80, 87, 37);
  text(`GITHUB   /   ${isoDate(project.observedAt)}`, width - MARGIN, 84, 27, {
    color: MINT,
    maxWidth: 480,
    bold: false,
    alignRight: true,
  });

  // Show the change when there is one to show, and for a pair only when both
  // were measured over the same period. Otherwise fall back to totals.
  const showChange = project.baseline !== null && (!other || shareBaseline(project, other));
  const amount = (item: MeasuredProject) => (showChange ? (item.starDelta ?? 0) : item.stars);
  const valueText = (item: MeasuredProject) =>
    showChange ? i18n.format.signed(amount(item)) : number(amount(item));
  const totals = (item: MeasuredProject, gap: string) =>
    `${number(item.stars)} ${m.metrics.stars}${gap}·${gap}${number(item.forks)} ${m.metrics.forks}`;

  const headline = !other
    ? project.name
    : showChange
      ? m.share.card.netChange
      : m.share.card.compared;
  const period =
    showChange && project.baseline
      ? `${isoDate(project.baseline[0])}  →  ${isoDate(project.observedAt)} UTC`
      : m.share.card.publicRepositories;
  text(headline, MARGIN, portrait ? 285 : 224, portrait ? 92 : 83);
  text(period, MARGIN, portrait ? 365 : 299, portrait ? 40 : 34, { color: PALE, bold: false });

  if (other) {
    const largest = Math.max(1, Math.abs(amount(project)), Math.abs(amount(other)));
    const fullWidth = width - MARGIN * 2;
    [project, other].forEach((item, index) => {
      const color = index === 0 ? MINT : VIOLET;
      const top = portrait ? 540 + index * 369 : 412 + index * 195;
      const barTop = top + (portrait ? 155 : 48);
      text(item.name, MARGIN, top, portrait ? 56 : 46, {
        maxWidth: fullWidth - (portrait ? 0 : 415),
      });
      text(valueText(item), width - MARGIN, top + (portrait ? 109 : 0), portrait ? 87 : 68, {
        color,
        maxWidth: 540,
        alignRight: true,
      });
      bar(MARGIN, barTop, fullWidth, 35, TRACK);
      if (amount(item) !== 0)
        bar(
          MARGIN,
          barTop,
          (fullWidth * Math.abs(amount(item))) / largest,
          35,
          amount(item) < 0 ? LOSS : color,
        );
      text(totals(item, '  '), MARGIN, top + (portrait ? 110 : 130), portrait ? 34 : 27, {
        color: PALE,
        maxWidth: portrait ? 555 : 850,
        bold: false,
      });
    });
  } else {
    text(valueText(project), MARGIN, portrait ? 710 : 557, portrait ? 236 : 210, { color: MINT });
    text(
      showChange ? m.share.card.netNewStars : `GitHub ${m.metrics.stars}`,
      MARGIN,
      portrait ? 825 : 643,
      portrait ? 77 : 57,
    );
    text(totals(project, '   '), MARGIN, portrait ? 1040 : 737, portrait ? 43 : 36, {
      color: PALE,
      bold: false,
    });
    if (project.xPosts !== null)
      text(
        m.share.card.xPosts(number(project.xPosts)),
        MARGIN,
        portrait ? 1140 : 784,
        portrait ? 43 : 30,
        { color: VIOLET },
      );
  }

  bar(MARGIN, height - 100, width - MARGIN * 2, 2, '#273745');
  text('Wealthior Labs', MARGIN, height - 42, 30);
  text('Source   /   GitHub API', width - MARGIN, height - 42, 26, {
    color: PALE,
    maxWidth: 550,
    bold: false,
    alignRight: true,
  });
}

/** The suggested text of the post, one line per project. */
export function shareText(
  project: MeasuredProject,
  other: MeasuredProject | undefined,
  { m, format }: I18n,
): string {
  const line = (item: MeasuredProject) => {
    const total = `${item.name} · ${format.number(item.stars)} ${m.metrics.stars}`;
    if (!item.baseline || item.starDelta === null) return total;
    return `${total} (${m.share.since(format.signed(item.starDelta), format.date(item.baseline[0]))})`;
  };
  const lines = other ? [line(project), line(other)] : [line(project)];
  return [...lines, '', `Wealthior Radar · GitHub · ${isoDate(project.observedAt)} UTC`].join('\n');
}
