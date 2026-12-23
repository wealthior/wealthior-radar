import type { Dot } from './layout';

/**
 * The radar as an object in space: a disc seen from above at an angle, with
 * a column for every project. The projection is parallel, which keeps the
 * maths small and every column upright. Kept apart from drawing so it can
 * be tested.
 */

/** How flat the disc appears: the ratio of its short to its long axis. */
export const FLATTENING = 0.46;
/** How much of a column's height remains visible from this angle. */
const UPRIGHT = Math.sqrt(1 - FLATTENING ** 2);
/** A column's height as a share of the disc radius, for the largest value. */
const TALLEST = 0.56;

export interface Camera {
  /** Where the centre of the disc lands on the screen. */
  centerX: number;
  centerY: number;
  /** Rotation of the disc around its axis, in radians. */
  yaw: number;
}

export interface ScreenPoint {
  x: number;
  y: number;
  /** Larger is nearer to the viewer. */
  depth: number;
}

/** Project a point given on the disc (x, y) at a height above it. */
export function project(camera: Camera, x: number, y: number, height = 0): ScreenPoint {
  const cos = Math.cos(camera.yaw);
  const sin = Math.sin(camera.yaw);
  const depth = x * sin + y * cos;
  return {
    x: camera.centerX + x * cos - y * sin,
    y: camera.centerY + depth * FLATTENING - height * UPRIGHT,
    depth,
  };
}

export interface Column {
  dot: Dot;
  height: number;
}

/**
 * A column per project. Distance from the centre is logarithmic, so the many
 * small values spread out. Height is close to proportional, so the few
 * large ones stand out as a skyline.
 */
export function columnsFor(dots: readonly Dot[], discRadius: number): Column[] {
  return dots.map((dot) => ({
    dot,
    height: Math.max(dot.loss ? 2 : 4, discRadius * TALLEST * dot.share ** 0.7),
  }));
}

export interface Footprint {
  column: Column;
  /** Centre of the base on the screen. */
  baseX: number;
  baseY: number;
  /** Centre of the top on the screen. */
  topY: number;
  depth: number;
}

/** Where every column stands on the screen, the farthest first, so they can be drawn in order. */
export function footprints(
  columns: readonly Column[],
  camera: Camera,
  /** Share of each column's height that has risen, from 0 to 1. */
  risen: (column: Column, index: number) => number = () => 1,
): Footprint[] {
  return columns
    .map((column, index) => {
      const base = project(camera, column.dot.x, column.dot.y);
      const top = project(camera, column.dot.x, column.dot.y, column.height * risen(column, index));
      return { column, baseX: base.x, baseY: base.y, topY: top.y, depth: base.depth };
    })
    .sort((a, b) => a.depth - b.depth);
}

/** The column under a point of the screen: the nearest one whose outline contains it. */
export function columnAt(
  ordered: readonly Footprint[],
  x: number,
  y: number,
  /** Extra room around thin columns, so they can be hit with a finger. */
  slack = 5,
): Footprint | undefined {
  for (let index = ordered.length - 1; index >= 0; index--) {
    const print = ordered[index];
    const reach = print.column.dot.radius + slack;
    if (
      Math.abs(x - print.baseX) <= reach &&
      y >= print.topY - reach * FLATTENING - slack &&
      y <= print.baseY + reach * FLATTENING
    )
      return print;
  }
  return undefined;
}
