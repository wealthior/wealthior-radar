import { type MeasuredProject, shareBaseline } from '../../domain/metrics';
import type { I18n } from '../../i18n';
import { isoDate } from '../../i18n/format';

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
// The card is always the night surface of the brand, whatever theme the page is in.
const NIGHT = '#04050a';
const STAGE = '#0a0f24';
const STAGE_RAISED = '#141c40';
const ULTRAMARINE = '#2340e8';
const PERIWINKLE = '#8c9bff';
const PAPER = '#f4f6fa';
const INK = '#eef1f8';
const SUBTLE = '#a1a9bb';
const LOSS = '#ff9d8e';
const SANS = '"Schibsted Grotesk", system-ui, sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, monospace';
const MIN_FONT_SIZE = 19;
/** The band at the foot: its height, and how far its top edge rises to the right. */
const BAND = 112;
const SLANT = 26;

interface TextOptions {
  color?: string;
  maxWidth?: number;
  /** Font weight of the text face. Ignored for figures, which have one weight. */
  weight?: 400 | 600 | 700;
  /** Figures are set in the monospaced face. */
  figures?: boolean;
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

  /** Draw one line of text, shrinking the font until it fits. Returns the drawn width. */
  const text = (value: string, x: number, y: number, size: number, options: TextOptions = {}) => {
    const {
      color = INK,
      maxWidth = width - MARGIN - x,
      weight = 600,
      alignRight = false,
    } = options;
    context.fillStyle = color;
    context.textAlign = alignRight ? 'right' : 'left';
    let fontSize = size;
    do {
      context.font = options.figures
        ? `500 ${fontSize}px ${MONO}`
        : `${weight} ${fontSize}px ${SANS}`;
      fontSize--;
    } while (context.measureText(value).width > maxWidth && fontSize > MIN_FONT_SIZE);
    context.fillText(value, x, y, maxWidth);
    return Math.min(context.measureText(value).width, maxWidth);
  };
  const bar = (x: number, y: number, barWidth: number, barHeight: number, color: string) => {
    context.fillStyle = color;
    context.beginPath();
    context.roundRect(x, y, barWidth, barHeight, Math.min(5, barWidth / 2));
    context.fill();
  };
  const disc = (x: number, y: number, radius: number, color: string) => {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  };
  /** A measured period. The arrow is drawn, since the fonts carry none. */
  const period = (from: string, to: string, x: number, y: number, size: number) => {
    const gap = size * 0.5;
    const length = size * 0.9;
    const start = x + text(from, x, y, size, { color: SUBTLE, figures: true }) + gap;
    const middle = y - size * 0.34;
    const head = size * 0.24;
    context.strokeStyle = SUBTLE;
    context.lineWidth = Math.max(2, size / 14);
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.beginPath();
    context.moveTo(start, middle);
    context.lineTo(start + length, middle);
    context.moveTo(start + length - head, middle - head);
    context.lineTo(start + length, middle);
    context.lineTo(start + length - head, middle + head);
    context.stroke();
    text(to, start + length + gap, y, size, { color: SUBTLE, figures: true });
  };

  // Ground: the night, with the radar's disc where the layout leaves room.
  // Its readings sit in the half that points away from the text.
  context.fillStyle = NIGHT;
  context.fillRect(0, 0, width, height);
  const scope = other
    ? { x: width - 150, y: 130, ring: 60, facing: 0.68 }
    : portrait
      ? { x: width - 170, y: height - 470, ring: 120, facing: 0.5 }
      : { x: width - 150, y: 330, ring: 130, facing: 1 };
  const reach = scope.ring * 4;
  [4, 3, 2, 1].forEach((ring) => {
    disc(scope.x, scope.y, ring * scope.ring, ring % 2 === 0 ? STAGE : '#070a18');
  });
  context.fillStyle = `${ULTRAMARINE}3d`;
  context.beginPath();
  context.moveTo(scope.x, scope.y);
  context.arc(
    scope.x,
    scope.y,
    reach,
    Math.PI * (scope.facing - 0.1),
    Math.PI * (scope.facing + 0.1),
  );
  context.closePath();
  context.fill();
  // Distance from the centre, angle off the facing direction, radius.
  const readings: [number, number, number][] = [
    [0.58, -0.06, 11],
    [0.44, 0.05, 7],
    [0.3, -0.16, 6],
    [0.52, 0.2, 8],
    [0.36, 0.28, 5],
    [0.6, -0.24, 6],
    [0.2, 0.1, 5],
  ];
  for (const [distance, offset, radius] of readings) {
    const angle = Math.PI * (scope.facing + offset);
    disc(
      scope.x + Math.cos(angle) * distance * reach,
      scope.y + Math.sin(angle) * distance * reach,
      (radius * scope.ring) / 130,
      PERIWINKLE,
    );
  }

  // Head: the Labs mark, the wordmark, the date.
  drawMark(context, MARGIN, 44, 76);
  const wordmark = text('Wealthior', MARGIN + 96, 95, 37, { weight: 700 });
  text('Radar', MARGIN + 106 + wordmark, 95, 37, { weight: 400, color: SUBTLE });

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
  const headlineY = portrait ? 300 : 232;
  const copyWidth = width - MARGIN * 2 - (portrait ? 200 : 420);
  text(headline, MARGIN, headlineY, portrait ? 84 : 76, { maxWidth: copyWidth });
  if (showChange && project.baseline)
    period(
      isoDate(project.baseline[0]),
      `${isoDate(project.observedAt)} UTC`,
      MARGIN,
      headlineY + (portrait ? 74 : 62),
      portrait ? 36 : 30,
    );
  else
    text(
      m.share.card.publicRepositories,
      MARGIN,
      headlineY + (portrait ? 74 : 62),
      portrait ? 36 : 30,
      {
        color: SUBTLE,
        weight: 400,
      },
    );

  if (other) {
    const largest = Math.max(1, Math.abs(amount(project)), Math.abs(amount(other)));
    const fullWidth = width - MARGIN * 2;
    [project, other].forEach((item, index) => {
      const color = index === 0 ? PERIWINKLE : PAPER;
      const top = portrait ? 580 + index * 350 : 418 + index * 178;
      const barTop = top + (portrait ? 150 : 40);
      text(item.name, MARGIN, top, portrait ? 54 : 44, {
        maxWidth: fullWidth - (portrait ? 0 : 440),
      });
      text(valueText(item), width - MARGIN, top + (portrait ? 106 : 0), portrait ? 84 : 62, {
        color,
        maxWidth: 420,
        figures: true,
        alignRight: true,
      });
      bar(MARGIN, barTop, fullWidth, 30, STAGE_RAISED);
      if (amount(item) !== 0)
        bar(
          MARGIN,
          barTop,
          (fullWidth * Math.abs(amount(item))) / largest,
          30,
          amount(item) < 0 ? LOSS : color,
        );
      text(totals(item, '  '), MARGIN, top + (portrait ? 106 : 112), portrait ? 32 : 25, {
        color: SUBTLE,
        maxWidth: portrait ? 555 : 850,
        figures: true,
      });
    });
  } else {
    const figureY = portrait ? 760 : 545;
    text(valueText(project), MARGIN, figureY, portrait ? 230 : 196, {
      color: PERIWINKLE,
      figures: true,
      maxWidth: width - MARGIN * 2 - (portrait ? 0 : 300),
    });
    text(
      showChange ? m.share.card.netNewStars : `GitHub ${m.metrics.stars}`,
      MARGIN,
      figureY + (portrait ? 106 : 80),
      portrait ? 70 : 52,
    );
    text(totals(project, '  '), MARGIN, figureY + (portrait ? 200 : 142), portrait ? 38 : 30, {
      color: SUBTLE,
      figures: true,
    });
    if (project.xPosts !== null)
      text(
        m.share.card.xPosts(number(project.xPosts)),
        MARGIN,
        figureY + (portrait ? 270 : 192),
        portrait ? 38 : 28,
        { color: INK, weight: 400 },
      );
  }

  // Foot: the ultramarine band with its slanted edge, as on the page.
  context.fillStyle = ULTRAMARINE;
  context.beginPath();
  context.moveTo(0, height - BAND + SLANT);
  context.lineTo(width, height - BAND);
  context.lineTo(width, height);
  context.lineTo(0, height);
  context.closePath();
  context.fill();
  const labs = text('Wealthior', MARGIN, height - 34, 30, { weight: 700, color: PAPER });
  text('Labs', MARGIN + 8 + labs, height - 34, 30, { weight: 400, color: PAPER });
  text(`GitHub API  ·  ${isoDate(project.observedAt)}`, width - MARGIN, height - 34, 25, {
    color: PAPER,
    maxWidth: 620,
    figures: true,
    alignRight: true,
  });
}

/** The Wealthior Labs mark, a chip in a circle, on the 384 unit grid of its master file. */
function drawMark(context: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  const ink = '#0a1020';
  context.save();
  context.translate(x, y);
  context.scale(size / 384, size / 384);
  context.lineCap = 'round';
  context.strokeStyle = ink;
  context.fillStyle = '#fff';

  context.lineWidth = 15;
  context.beginPath();
  context.arc(192, 192, 179.5, 0, Math.PI * 2);
  context.fill();
  context.stroke();

  context.lineWidth = 12;
  context.stroke(
    new Path2D(
      'M142 119V83M192 119V83M242 119V83M142 265v36M192 265v36M242 265v36M119 164H83M119 220H83M265 164h36M265 220h36',
    ),
  );
  context.lineWidth = 15;
  for (const [edge, extent, radius, filled] of [
    [119, 146, 13, true],
    [151, 82, 6, false],
  ] as const) {
    context.beginPath();
    context.roundRect(edge, edge, extent, extent, radius);
    if (filled) context.fill();
    context.stroke();
  }
  const pads: [number, number, boolean][] = [
    [142, 68, false],
    [242, 68, false],
    [142, 316, false],
    [242, 316, false],
    [68, 220, false],
    [316, 220, false],
    [192, 68, true],
    [192, 316, true],
    [68, 164, true],
    [316, 164, true],
  ];
  context.lineWidth = 12;
  for (const [padX, padY, solid] of pads) {
    context.beginPath();
    context.arc(padX, padY, solid ? 16 : 12, 0, Math.PI * 2);
    if (solid) {
      context.fillStyle = ink;
      context.fill();
    } else context.stroke();
  }
  context.restore();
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
