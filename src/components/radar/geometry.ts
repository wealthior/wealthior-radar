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

export interface LabelBox {
  /** Centre of the label and the point it stands on. */
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Labels stand above their point. One that would cover an earlier label is
 * lifted until it is free, so every name stays readable. Returns the lift of
 * each label in the order given.
 */
export function liftLabels(labels: readonly LabelBox[], step = 8, limit = 120): number[] {
  const placed: { x: number; width: number; top: number; bottom: number }[] = [];
  return labels.map((label) => {
    let lift = 0;
    const covers = () =>
      placed.some(
        (other) =>
          Math.abs(other.x - label.x) < (other.width + label.width) / 2 &&
          label.y - lift - label.height < other.bottom &&
          label.y - lift > other.top,
      );
    while (covers() && lift < limit) lift += step;
    placed.push({
      x: label.x,
      width: label.width,
      top: label.y - lift - label.height,
      bottom: label.y - lift,
    });
    return lift;
  });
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
