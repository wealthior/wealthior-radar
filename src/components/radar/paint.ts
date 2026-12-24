import type { MeasuredProject } from '../../domain/metrics';
import { repositoryOf } from '../../domain/project';
import { DIAL, EMBER, INK, withAlpha } from './colors';
import { bearingOf, POINT_SIZE, type Slot } from './geometry';
import type { Terrain } from './terrain';

/**
 * Everything the stage draws on its canvas. The functions here only paint:
 * what stands where is decided by `layout`, `geometry` and `terrain`.
 */

/** Seconds the beam takes for one turn. Slow enough to read a dot before it comes round again. */
export const SWEEP = 8;
/** Width of the solid ring around the dial that carries the scale. */
export const bezelWidth = (wide: boolean) => (wide ? 34 : 23);
/** Radius of a leader's dot where it carries its place as a number. */
export const BADGE = 10.5;

export interface Blip {
  project: MeasuredProject;
  color: string;
  size: number;
  /** Polar position around the centre of the dial, and where it is heading. */
  angle: number;
  reach: number;
  targetAngle: number;
  targetReach: number;
  opacity: number;
  targetOpacity: number;
  x: number;
  y: number;
}

export interface Model {
  width: number;
  height: number;
  /** Wide screens show cards beside the dial; narrow ones number the leaders instead. */
  wide: boolean;
  cx: number;
  cy: number;
  radius: number;
  blips: Map<number, Blip>;
  /** Place of each leader by repository ID, starting at 0. */
  places: Map<number, number>;
  cards: Slot[];
  /** When the cards last changed, so their lines can draw in. */
  cardsSince: number;
  points: Float32Array;
  levels: Uint8Array;
  /** Radii of the scale rings. */
  rings: number[];
  /** 0 shows the radar, 1 the mountain range. */
  mix: number;
  /** How far the current range has risen, from 0 to 1. Below 1 it stands in front of the previous one. */
  rise: number;
  /** 0 shows six sectors, 1 one topic fanned out over the whole dial. */
  focus: number;
  picked: number;
  hovered: number;
  terrain: Terrain | null;
  range: HTMLCanvasElement | null;
  /** The range of the ranking before, until the new one has risen. */
  previousRange: HTMLCanvasElement | null;
}

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const easeOut = (value: number) => 1 - (1 - clamp(value)) ** 3;
export const easeInOut = (value: number) =>
  value < 0.5 ? 4 * value ** 3 : 1 - (-2 * value + 2) ** 3 / 2;
const scatter = (seed: number) => {
  const wave = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return wave - Math.floor(wave);
};

/** Soft lights are drawn from a cached sprite, far cheaper than a gradient per light and frame. */
const sprites = new Map<string, HTMLCanvasElement>();
function sprite(color: string): HTMLCanvasElement {
  const cached = sprites.get(color);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d');
  if (context) {
    const glow = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    glow.addColorStop(0, withAlpha(color, 0.95));
    glow.addColorStop(0.22, withAlpha(color, 0.42));
    glow.addColorStop(1, withAlpha(color, 0));
    context.fillStyle = glow;
    context.fillRect(0, 0, 128, 128);
  }
  sprites.set(color, canvas);
  return canvas;
}
function light(
  g: CanvasRenderingContext2D,
  color: string,
  x: number,
  y: number,
  radius: number,
  opacity: number,
) {
  if (opacity <= 0.01) return;
  g.globalAlpha = Math.min(1, opacity);
  g.drawImage(sprite(color), x - radius, y - radius, 2 * radius, 2 * radius);
}

/** A circle with four short marks around it: the sign of the chosen project. */
function reticle(g: CanvasRenderingContext2D, x: number, y: number, radius: number, time: number) {
  g.strokeStyle = INK;
  g.lineWidth = 2;
  g.beginPath();
  g.arc(x, y, radius, 0, 7);
  g.stroke();
  g.beginPath();
  for (let mark = 0; mark < 4; mark++) {
    const angle = time * 0.25 + (mark * Math.PI) / 2;
    g.moveTo(x + Math.cos(angle) * (radius + 4), y + Math.sin(angle) * (radius + 4));
    g.lineTo(x + Math.cos(angle) * (radius + 10), y + Math.sin(angle) * (radius + 10));
  }
  g.stroke();
}

/** Where the beam points, in degrees clockwise from the top, or -1 before it starts. */
export const beamAt = (time: number) => (time > 0.5 ? (((time - 0.5) / SWEEP) * 360) % 360 : -1);

const LEVELS = 8;

export function paintRadar(g: CanvasRenderingContext2D, model: Model, time: number, now: number) {
  const { cx, cy, radius, wide, focus } = model;
  const visible = 1 - easeInOut(model.mix);
  const beam = beamAt(time);
  const live = beam >= 0;
  const cooling = (bearing: number, pace: number) =>
    live ? Math.exp(-((((beam - bearing + 360) % 360) / 360) * SWEEP) / pace) : 0;
  const shrink = 1 - 0.08 * model.mix;
  g.save();
  g.translate(cx, cy);
  g.scale(shrink, shrink);
  g.translate(-cx, -cy);

  // The instrument: a solid bezel that carries the scale, and the darker dial inside it.
  const grown = easeOut(time / 1.2);
  const opening = visible * easeOut(time / 0.7);
  g.globalAlpha = opening;
  g.beginPath();
  g.arc(cx, cy, (radius + bezelWidth(wide)) * grown, 0, 7);
  g.fillStyle = '#16181d';
  g.fill();
  const face = g.createRadialGradient(cx, cy, 0, cx, cy, radius);
  face.addColorStop(0, '#15181e');
  face.addColorStop(1, DIAL);
  g.beginPath();
  g.arc(cx, cy, radius * grown, 0, 7);
  g.fillStyle = face;
  g.fill();

  // The dial is a field of fine points. The beam excites them and they cool down behind it.
  const count = model.points.length / POINT_SIZE;
  const revealed = clamp((time - 0.15) / 1.1) * radius;
  for (let index = 0; index < count; index++) {
    const distance = model.points[index * POINT_SIZE + 2];
    model.levels[index] =
      distance > revealed
        ? 255
        : Math.min(LEVELS - 1, (cooling(model.points[index * POINT_SIZE + 1], 1.05) * LEVELS) | 0);
  }
  for (let level = 0; level < LEVELS; level++) {
    const heat = level / (LEVELS - 1);
    const size = 1.15 + 0.75 * heat;
    g.beginPath();
    for (let index = 0; index < count; index++) {
      if (model.levels[index] !== level) continue;
      const angle = model.points[index * POINT_SIZE];
      const distance = model.points[index * POINT_SIZE + 2];
      g.rect(
        cx + distance * Math.cos(angle) - size / 2,
        cy + distance * Math.sin(angle) - size / 2,
        size,
        size,
      );
    }
    g.fillStyle =
      level === 0
        ? withAlpha(INK, 0.11)
        : `rgba(255,${Math.round(190 - 60 * heat)},${Math.round(150 - 100 * heat)},${0.14 + 0.7 * heat})`;
    g.fill();
  }

  // Scale rings, and the lines between the six topics.
  g.lineCap = 'round';
  g.lineWidth = 1.5;
  g.strokeStyle = withAlpha(INK, 0.3);
  g.setLineDash([2, 7]);
  model.rings.forEach((ring, index) => {
    g.beginPath();
    g.arc(cx, cy, ring * easeOut((time - 0.12 * index) / 1.2), 0, 7);
    g.stroke();
  });
  g.setLineDash([]);
  g.strokeStyle = withAlpha(INK, 0.13);
  g.globalAlpha = opening * (1 - focus);
  for (let sector = 0; sector < 6; sector++) {
    const angle = ((-90 + sector * 60) * Math.PI) / 180;
    g.beginPath();
    g.moveTo(cx + radius * 0.06 * Math.cos(angle), cy + radius * 0.06 * Math.sin(angle));
    g.lineTo(cx + radius * grown * Math.cos(angle), cy + radius * grown * Math.sin(angle));
    g.stroke();
  }

  // The beam: one clean line.
  if (live) {
    const angle = ((beam - 90) * Math.PI) / 180;
    const endX = cx + radius * Math.cos(angle);
    const endY = cy + radius * Math.sin(angle);
    const line = g.createLinearGradient(cx, cy, endX, endY);
    line.addColorStop(0, 'rgba(255,170,110,0)');
    line.addColorStop(0.3, 'rgba(255,170,110,.75)');
    line.addColorStop(1, 'rgba(255,236,214,1)');
    g.globalAlpha = visible * clamp((time - 0.5) / 0.8);
    g.strokeStyle = line;
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(endX, endY);
    g.stroke();
  }
  g.globalAlpha = visible;
  g.strokeStyle = EMBER;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(cx - 8, cy);
  g.lineTo(cx + 8, cy);
  g.moveTo(cx, cy - 8);
  g.lineTo(cx, cy + 8);
  g.stroke();

  // Lines from the leaders to their cards. Across the dial only the chosen one is drawn.
  model.cards.forEach((card, index) => {
    const blip = model.blips.get(card.id);
    if (!blip) return;
    const chosen = card.id === model.picked || card.id === model.hovered;
    if (!chosen && blip.x < cx - 6) return;
    const knee = card.x - 26;
    const slanted = Math.hypot(knee - blip.x, card.y - blip.y);
    const drawn = clamp((now - model.cardsSince - 350 - index * 80) / 600) * (slanted + 26);
    g.globalAlpha = visible * blip.opacity * (chosen ? 1 : 0.6);
    g.strokeStyle = blip.color;
    g.lineWidth = chosen ? 2.2 : 1.5;
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(blip.x, blip.y);
    if (drawn < slanted) {
      const part = drawn / slanted;
      g.lineTo(blip.x + (knee - blip.x) * part, blip.y + (card.y - blip.y) * part);
    } else {
      g.lineTo(knee, card.y);
      g.lineTo(knee + (drawn - slanted), card.y);
    }
    g.stroke();
    if (drawn >= slanted + 26) {
      g.globalAlpha = visible * blip.opacity;
      g.fillStyle = blip.color;
      g.beginPath();
      g.arc(card.x, card.y, 3.5, 0, 7);
      g.fill();
    }
  });

  // Dots: each brightens as the beam passes and then settles. Leaders are drawn last, on top.
  const blips = [...model.blips.values()].reverse();
  for (const blip of blips) {
    if (blip.opacity < 0.01) continue;
    const born = clamp((time - 0.3 - blip.reach / radius) / 0.45);
    if (born <= 0) continue;
    const id = blip.project.id;
    const place = model.places.get(id);
    const numbered = place !== undefined && !wide;
    const chosen = id === model.picked || id === model.hovered;
    const heat = chosen ? 1 : cooling(bearingOf(blip.x - cx, blip.y - cy), 0.9);
    const base = numbered ? BADGE : blip.size * (1 + 0.35 * focus);
    const size = base * (1 + (numbered ? 0.08 : 0.22) * heat) * (0.5 + 0.5 * easeOut(born));
    const opacity = visible * born * blip.opacity;
    if (place !== undefined) {
      g.globalAlpha = opacity;
      g.strokeStyle = blip.color;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(blip.x, blip.y, base + 6, 0, 7);
      g.stroke();
    }
    g.globalAlpha = opacity;
    g.fillStyle = blip.color;
    g.strokeStyle = DIAL;
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(blip.x, blip.y, size, 0, 7);
    g.fill();
    g.stroke();
    if (heat > 0.03 && !numbered) {
      g.globalAlpha = opacity * 0.5 * heat;
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(blip.x, blip.y, size - 0.8, 0, 7);
      g.fill();
    }
    if (numbered) {
      g.globalAlpha = opacity;
      g.fillStyle = DIAL;
      g.font = '800 12.5px "Schibsted Grotesk", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(place + 1), blip.x, blip.y + 0.5);
    }
    if (id === model.hovered && id !== model.picked) {
      g.globalAlpha = visible;
      g.strokeStyle = withAlpha(INK, 0.85);
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(blip.x, blip.y, size + 5, 0, 7);
      g.stroke();
    }
  }

  // The chosen project: a reticle, and its name where no card already shows it.
  const chosen = model.blips.get(model.picked);
  if (chosen && chosen.opacity > 0.3) {
    const leader = model.places.has(model.picked);
    const body = leader && !wide ? BADGE : chosen.size * (1 + 0.35 * focus);
    const around = leader ? body + 12 : body * 1.25 + 7;
    g.globalAlpha = visible * chosen.opacity;
    reticle(g, chosen.x, chosen.y, around, time);
    if (!model.cards.some((card) => card.id === model.picked)) {
      const leftwards = chosen.x > cx;
      const x = chosen.x + (leftwards ? -1 : 1) * (around + 16);
      const y = clamp(chosen.y, 12, model.height - 12);
      g.font = '700 14px "Schibsted Grotesk", sans-serif';
      g.textAlign = leftwards ? 'right' : 'left';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.lineWidth = 5;
      g.strokeStyle = DIAL;
      g.strokeText(repositoryOf(chosen.project), x, y);
      g.fillStyle = INK;
      g.fillText(repositoryOf(chosen.project), x, y);
    }
  }
  g.restore();
  g.globalAlpha = 1;
}

/**
 * Replace the mountain range. A new ranking rises in front of the old one.
 * The view stays what it is: only `mix` decides between radar and mountains.
 */
export function showRange(
  model: Model,
  next: { terrain: Terrain; range: HTMLCanvasElement },
  rises: boolean,
): void {
  const inView = model.mix === 1 && model.range !== null;
  model.previousRange = rises && inView ? model.range : null;
  model.rise = rises && inView ? 0 : 1;
  model.terrain = next.terrain;
  model.range = next.range;
}

/** What a frame shows. Both views are painted only while one turns into the other. */
export const visibleLayers = ({ mix }: Pick<Model, 'mix'>) => ({
  radar: mix < 0.999,
  range: mix > 0.001,
  travel: mix > 0.001 && mix < 0.999,
});

export function paintRange(g: CanvasRenderingContext2D, model: Model, time: number) {
  const { terrain, range, width, height, wide } = model;
  if (!terrain || !range) return;
  const visible = clamp(model.mix * 1.6);
  const raised = easeInOut(model.mix) * (0.55 + 0.45 * easeOut(model.rise));
  const opacity = visible * clamp(model.rise * 2.5);
  const top = height * (1 - raised);
  const lifted = (y: number) => height - (height - y) * raised;
  const peaks = terrain.summits.filter((summit) => summit.peak);
  const leader = peaks.find((summit) => summit.leader) ?? peaks[0];

  // Light behind the range: the mountains stand in front of it as silhouettes.
  g.globalCompositeOperation = 'lighter';
  if (leader)
    light(
      g,
      EMBER,
      leader.x,
      lifted(leader.y) + height * 0.16,
      height * (wide ? 0.8 : 0.72),
      visible * (0.5 + 0.04 * Math.sin(time * 0.45)),
    );
  if (model.previousRange) {
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = visible * (1 - easeOut(model.rise));
    g.drawImage(model.previousRange, 0, 0, width, height);
    g.globalCompositeOperation = 'lighter';
  }
  for (const peak of peaks)
    light(g, '#ff9a50', peak.x, lifted(peak.y) + 14, peak.spread * 2.1, opacity * 0.3);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = opacity;
  g.drawImage(range, 0, 0, range.width, range.height, 0, top, width, height * raised);

  g.globalCompositeOperation = 'lighter';
  // Low mist drifting through the valleys.
  for (let bank = 0; bank < 4; bank++) {
    const size = wide ? 280 : 180;
    const x =
      ((scatter(bank + 70) * (width + 2 * size) + time * (5 + 3 * bank)) % (width + 2 * size)) -
      size;
    light(g, '#ff8038', x, lifted(height * (0.7 + 0.05 * bank)), size, opacity * 0.1);
  }
  // A little glow rising slowly from the peaks.
  for (let ember = 0; ember < (wide ? 22 : 12); ember++) {
    const peak = peaks[ember % peaks.length];
    if (!peak) break;
    const pace = scatter(ember + 11);
    const side = scatter(ember + 37);
    const progress = (time * (0.025 + 0.03 * pace) + scatter(ember + 23)) % 1;
    light(
      g,
      '#ffa560',
      peak.x + (side - 0.5) * peak.spread * 1.4 + Math.sin(time * 0.4 + ember) * 12 * progress,
      lifted(peak.y + 20 * side) - progress * (70 + 110 * pace),
      4 + 3 * side,
      opacity * Math.sin(Math.PI * progress) * 0.5,
    );
  }
  for (const summit of terrain.summits) {
    const chosen = summit.id === model.picked || summit.id === model.hovered;
    if (summit.peak)
      light(
        g,
        '#ffb27a',
        summit.x,
        lifted(summit.y),
        (wide ? 34 : 24) * (summit.leader ? 1.3 : 1) * (chosen ? 1.25 : 1),
        opacity * 0.9,
      );
    else
      light(
        g,
        '#ff9a50',
        summit.x,
        lifted(summit.y),
        chosen ? 18 : 7,
        opacity * (chosen ? 0.85 : 0.3),
      );
  }
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = opacity;
  for (const summit of terrain.summits) {
    const chosen = summit.id === model.picked || summit.id === model.hovered;
    g.fillStyle = summit.peak || chosen ? '#fff6ea' : 'rgba(255,190,140,.75)';
    g.beginPath();
    g.arc(summit.x, lifted(summit.y), summit.peak ? (wide ? 4.5 : 3.8) : chosen ? 2.6 : 1.4, 0, 7);
    g.fill();
  }
  const picked = terrain.summits.find((summit) => summit.id === model.picked);
  if (picked) reticle(g, picked.x, lifted(picked.y), picked.peak ? 13 : 9, time);

  // The ground dissolves into the page.
  const fog = g.createLinearGradient(0, height * 0.84, 0, height);
  fog.addColorStop(0, 'rgba(10,11,13,0)');
  fog.addColorStop(1, 'rgba(10,11,13,1)');
  g.fillStyle = fog;
  g.fillRect(0, height * 0.84, width, height * 0.16);
  g.globalAlpha = 1;
}

/** While the view changes, the leaders travel from their place on the dial to their summit. */
export function paintTravel(g: CanvasRenderingContext2D, model: Model) {
  if (!model.terrain) return;
  const progress = easeInOut(model.mix);
  const opacity = Math.sin(Math.PI * model.mix);
  g.globalCompositeOperation = 'lighter';
  for (const summit of model.terrain.summits) {
    const blip = model.blips.get(summit.id);
    if (!summit.peak || !blip) continue;
    const x = blip.x + (summit.x - blip.x) * progress;
    const y = blip.y + (summit.y - blip.y) * progress - Math.sin(Math.PI * progress) * 40;
    light(g, blip.color, x, y, 16, opacity * (1 - progress) * 0.8);
    light(g, '#ffb27a', x, y, 18, opacity * progress * 0.8);
    light(g, '#ffffff', x, y, 5, opacity);
  }
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
}
