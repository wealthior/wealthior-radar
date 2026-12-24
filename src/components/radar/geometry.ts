/**
 * Geometry of the stage that has nothing to do with drawing, so it can be
 * tested: the points of the dial, the column of leader cards, labels that
 * make room for each other and what lies under the pointer.
 */

/** Degrees clockwise from twelve o'clock, the way the beam turns. */
export function bearingOf(x: number, y: number): number {
  return ((Math.atan2(y, x) * 180) / Math.PI + 450) % 360;
}

/** Values per point in the array `dialPoints` returns: angle, bearing, distance. */
export const POINT_SIZE = 3;

/**
 * The dial is a field of fine points on concentric rings, evenly spaced along
 * each ring and offset from ring to ring. The beam lights them up as it passes.
 */
export function dialPoints(radius: number, spacing: number): Float32Array {
  const points: number[] = [];
  let ring = 0;
  for (let distance = spacing * 1.6; distance < radius - 3; distance += spacing, ring++) {
    const count = Math.round((2 * Math.PI * distance) / spacing);
    const offset = ring % 2 ? Math.PI / count : 0;
    for (let index = 0; index < count; index++) {
      const angle = offset + (index * 2 * Math.PI) / count;
      points.push(angle, ((angle * 180) / Math.PI + 450) % 360, distance);
    }
  }
  return new Float32Array(points);
}

export interface Slot {
  id: number;
  /** Left edge and vertical centre of the card. */
  x: number;
  y: number;
}

/**
 * Leader cards stand in one column beside the disc, in the vertical order of
 * their dots. Sorted like this, no line from a dot to its card crosses another.
 */
export function cardColumn(
  dots: readonly { id: number; y: number }[],
  left: number,
  centre: number,
  cardHeight: number,
  gap: number,
): Slot[] {
  const sorted = [...dots].sort((a, b) => a.y - b.y);
  const top = centre - (sorted.length * cardHeight + (sorted.length - 1) * gap) / 2;
  return sorted.map((dot, index) => ({
    id: dot.id,
    x: left,
    y: top + index * (cardHeight + gap) + cardHeight / 2,
  }));
}

export interface Label {
  /** The point the label stands on. */
  x: number;
  y: number;
  /** Length of the stem between the point and the text. */
  stem: number;
  text: { width: number; height: number };
  /** Side of the picture above the text, and the space between the two. */
  icon: number;
  gap: number;
}

export interface Placement {
  /** How far the label is raised above its usual place. */
  lift: number;
  /** Set where the text has to be shortened: the width it may take. */
  width?: number;
}

const LIFT_STEP = 6;
/** Room between two labels, and the least a shortened text keeps on each side of its stem. */
const LABEL_SPACE = 2;
const SHORTEST_HALF = 22;

/** Vertical extent of the text and the picture of a label. */
function extent({ y, stem, text, icon, gap }: Label, lift: number) {
  const bottom = y - stem - lift;
  const top = bottom - text.height;
  return { text: { top, bottom }, icon: { top: top - gap - icon, bottom: top - gap } };
}
type Extent = ReturnType<typeof extent>;
const overlaps = (a: Extent['text'], b: Extent['text']) => a.top < b.bottom && b.top < a.bottom;

/**
 * Labels stand above their point on a stem. One that would cover another is
 * lifted until it is free, but never beyond the upper edge of the stage. Text
 * and picture count separately: a neighbour may stand beside a bare stem.
 * Where the stage has no free place above, the names are shortened instead.
 * Earlier labels take precedence over later ones.
 */
export function placeLabels(labels: readonly Label[]): Placement[] {
  const placed: { x: number; half: number; icon: number; at: Extent; result: Placement }[] = [];
  for (const label of labels) {
    const icon = label.icon / 2;
    let half = label.text.width / 2;
    const isFree = (at: Extent) =>
      placed.every((other) => {
        const distance = Math.abs(other.x - label.x) - LABEL_SPACE;
        return !(
          (overlaps(at.text, other.at.text) && half + other.half > distance) ||
          (overlaps(at.text, other.at.icon) && half + other.icon > distance) ||
          (overlaps(at.icon, other.at.text) && icon + other.half > distance) ||
          (overlaps(at.icon, other.at.icon) && icon + other.icon > distance)
        );
      });

    const room = extent(label, 0).icon.top;
    let lift = 0;
    while (lift <= room && !isFree(extent(label, lift))) lift += LIFT_STEP;
    if (lift > room) lift = 0;
    const at = extent(label, lift);
    const result: Placement = { lift };

    if (!isFree(at)) {
      for (const other of placed) {
        const distance = Math.abs(other.x - label.x) - LABEL_SPACE;
        let otherHalf = other.half;
        if (overlaps(at.text, other.at.icon)) half = Math.min(half, distance - other.icon);
        if (overlaps(at.icon, other.at.text)) otherHalf = Math.min(otherHalf, distance - icon);
        if (overlaps(at.text, other.at.text) && half + otherHalf > distance) {
          half = Math.min(half, Math.max(SHORTEST_HALF, distance - otherHalf));
          otherHalf = Math.min(otherHalf, distance - half);
        }
        if (otherHalf < other.half) {
          other.half = otherHalf;
          other.result.width = 2 * otherHalf;
        }
      }
      if (half < label.text.width / 2) result.width = 2 * half;
    }
    placed.push({ x: label.x, half, icon, at, result });
  }
  return placed.map(({ result }) => result);
}

/**
 * Index of the target closest to a point, measured from the target's edge,
 * or -1 when none is within reach. Fingers get a longer reach than a mouse.
 */
export function closest(
  targets: readonly { x: number; y: number; radius: number }[],
  x: number,
  y: number,
  reach: number,
): number {
  let best = -1;
  let bestDistance = reach;
  targets.forEach((target, index) => {
    const distance = Math.hypot(target.x - x, target.y - y) - target.radius;
    if (distance <= bestDistance) {
      best = index;
      bestDistance = distance;
    }
  });
  return best;
}
