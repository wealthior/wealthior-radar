import type { MeasuredProject } from '../../domain/metrics';
import type { Metric } from '../../domain/ranking';

/**
 * The second view of the stage: the ranking as a mountain range.
 *
 * A height field seen in perspective, drawn as rows of points from the horizon
 * towards the viewer and lit from the left. The leaders stand side by side on
 * one ridge at the same depth, so their heights on screen stay proportional to
 * their values. The projects after them are foothills in front of and behind
 * that ridge. Nothing here is random between visits: positions derive from the
 * repository ID.
 */

/** How many projects get a summit with a name. */
export const PEAKS = 5;
/** Depth of the ridge the leaders stand on, from 0 (near) to 1 (horizon). */
const RIDGE = 0.45;
/** Places along the ridge by rank: the leader in the middle, the others alternating outwards. */
const ORDER = [3, 1, 0, 2, 4];
/** A summit never sinks into the ground, however small its value. */
const SMALLEST = 0.06;

export interface Summit {
  /** Repository ID. */
  id: number;
  x: number;
  y: number;
  /** Whether this is one of the named peaks or a foothill. */
  peak: boolean;
  leader: boolean;
  /** Half the width of the mountain at its foot, in pixels. */
  spread: number;
}

export interface Terrain {
  /** The named peaks from left to right, then the foothills that are on screen. */
  summits: Summit[];
  /** Draws the range. The context is expected to be scaled to CSS pixels. */
  paint(context: CanvasRenderingContext2D): void;
}

interface Mount {
  id: number;
  x: number;
  depth: number;
  share: number;
  spread: number;
}

/** A number between 0 and 1 that is always the same for the same seed. */
function scatter(seed: number): number {
  const wave = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return wave - Math.floor(wave);
}

function valueNoise(x: number, y: number): number {
  const column = Math.floor(x);
  const row = Math.floor(y);
  const corner = (a: number, b: number) => {
    const wave = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return wave - Math.floor(wave);
  };
  const u = (x - column) ** 2 * (3 - 2 * (x - column));
  const v = (y - row) ** 2 * (3 - 2 * (y - row));
  return (
    (corner(column, row) * (1 - u) + corner(column + 1, row) * u) * (1 - v) +
    (corner(column, row + 1) * (1 - u) + corner(column + 1, row + 1) * u) * v
  );
}

/** Soft, rolling noise for the ground. */
const rolling = (x: number, y: number) =>
  0.5 * valueNoise(x, y) +
  0.25 * valueNoise(x * 2.03, y * 2.03) +
  0.125 * valueNoise(x * 4.1, y * 4.1) +
  0.0625 * valueNoise(x * 8.3, y * 8.3);

/** Noise with sharp creases, which reads as rock. Between 0 and 1. */
function creased(x: number, y: number): number {
  let sum = 0;
  let weight = 0.5;
  let frequency = 1;
  for (let octave = 0; octave < 4; octave++) {
    sum += weight * (1 - Math.abs(2 * valueNoise(x * frequency, y * frequency) - 1));
    weight *= 0.5;
    frequency *= 2.1;
  }
  return sum / 0.9375;
}

export function createTerrain(
  projects: readonly MeasuredProject[],
  metric: Metric,
  width: number,
  height: number,
  wide: boolean,
  /** Room the leader's label needs above its summit, in pixels. */
  headroom: number,
): Terrain {
  const value = (project: MeasuredProject) => Math.max(0, project[metric] ?? 0);
  const largest = Math.max(1, ...projects.map(value));
  const count = Math.min(PEAKS, projects.length);
  const order = ORDER.filter((rank) => rank < count);
  const places =
    count === PEAKS
      ? wide
        ? [0.11, 0.3, 0.5, 0.7, 0.89]
        : [0.09, 0.29, 0.5, 0.71, 0.91]
      : order.map((_, index) => (index + 1) / (count + 1));

  const peaks: Mount[] = order.map((rank, index) => {
    const share = Math.max(SMALLEST, value(projects[rank]) / largest);
    return {
      id: projects[rank].id,
      x: width * places[index],
      depth: RIDGE,
      share,
      spread: width * (wide ? 0.082 : 0.118) * (0.72 + 0.45 * share),
    };
  });
  const hills: Mount[] = projects.slice(count, count + (wide ? 34 : 20)).map((project) => ({
    id: project.id,
    x: width * (-0.08 + 1.16 * scatter(project.id)),
    depth:
      scatter(project.id + 3) < 0.5
        ? 0.04 + 0.3 * scatter(project.id + 5)
        : 0.6 + 0.36 * scatter(project.id + 5),
    share: Math.max(0.03, value(project) / largest) * 0.9,
    spread: width * (0.03 + 0.03 * scatter(project.id + 7)),
  }));

  /** Height of the ground at a place, where 1 is the summit of the leader. */
  function heightAt(x: number, depth: number): number {
    const rock = creased((x / width) * 7, depth * 5);
    let ground = 0;
    for (const peak of peaks) {
      const distance =
        (Math.abs(x - peak.x) / peak.spread) ** 1.08 + (Math.abs(depth - peak.depth) / 0.17) ** 1.3;
      if (distance >= 9) continue;
      const slope = Math.exp(-distance * 1.12);
      // The rock gets rougher down the flank and leaves the summit at its exact height.
      ground = Math.max(ground, peak.share * slope * (1 + 1.7 * (rock - 0.5) * (1 - slope)));
    }
    for (const hill of hills) {
      const distance = ((x - hill.x) / hill.spread) ** 2 + ((depth - hill.depth) / 0.1) ** 2;
      if (distance >= 12) continue;
      const slope = Math.exp(-0.5 * distance);
      ground = Math.max(ground, hill.share * slope * (1 + 0.8 * (rock - 0.5) * (1 - slope)));
    }
    return ground + 0.02 * rolling((x / width) * 12, depth * 8.5);
  }

  // Perspective: far rows shrink towards the horizon.
  const near = (depth: number) => 1 / (1 + depth * 1.15);
  const closeness = (depth: number) => (near(depth) - near(1)) / (1 - near(1));
  const horizon = height * 0.6;
  const floor = (depth: number) => horizon + (height - horizon) * closeness(depth);
  const rise = Math.min(height * (wide ? 0.64 : 0.56), (floor(RIDGE) - headroom) / near(RIDGE));
  const acrossAt = (x: number, depth: number) =>
    width / 2 + ((x - width / 2) * near(depth)) / near(RIDGE);
  const downAt = (depth: number, ground: number) => floor(depth) - ground * rise * near(depth);

  const summitOf = (mount: Mount, peak: boolean): Summit => ({
    id: mount.id,
    x: acrossAt(mount.x, mount.depth),
    y: downAt(mount.depth, heightAt(mount.x, mount.depth)),
    peak,
    leader: mount.id === projects[0]?.id,
    spread: mount.spread,
  });

  function paint(context: CanvasRenderingContext2D) {
    const rows = wide ? 150 : 112;
    const columns = wide ? 300 : 150;
    const start = -0.3 * width;
    const step = (1.6 * width) / columns;
    const heights = new Float32Array(columns + 1);
    const across = new Float32Array(columns + 1);
    const down = new Float32Array(columns + 1);
    for (let row = 0; row < rows; row++) {
      const depth = 1 - row / (rows - 1);
      const close = closeness(depth);
      const shift = row % 2 ? step / 2 : 0;
      for (let column = 0; column <= columns; column++) {
        const x = start + column * step + shift;
        heights[column] = heightAt(x, depth);
        across[column] = acrossAt(x, depth);
        down[column] = downAt(depth, heights[column]);
      }
      // Each row hides what lies behind it, which gives the range its silhouettes.
      context.beginPath();
      context.moveTo(across[0], height + 4);
      for (let column = 0; column <= columns; column++)
        context.lineTo(across[column], down[column]);
      context.lineTo(across[columns], height + 4);
      context.closePath();
      context.fillStyle = '#090a0c';
      context.fill();
      context.strokeStyle = `rgba(255,128,56,${0.03 + 0.1 * close})`;
      context.lineWidth = 0.7;
      context.beginPath();
      context.moveTo(across[0], down[0]);
      for (let column = 1; column <= columns; column++)
        context.lineTo(across[column], down[column]);
      context.stroke();

      const size = (wide ? 0.85 : 0.8) + (wide ? 1.25 : 1.05) * close;
      const haze = 0.3 + 0.7 * close;
      for (let column = 1; column < columns; column++) {
        if (across[column] < -4 || across[column] > width + 4) continue;
        const ground = Math.min(1, heights[column]);
        // Light from the left: a slope facing it is bright, the far side stays dim.
        const lit = Math.min(
          1,
          Math.max(
            0,
            0.52 + ((heights[column - 1] - heights[column + 1]) * rise * 1.05) / (2 * step),
          ),
        );
        const warmth = Math.min(1, ground * 1.2);
        const opacity = Math.min(
          1,
          (0.1 + ground ** 0.55) * (0.5 + 0.5 * lit) * haze + 0.05 * haze,
        );
        const green = Math.round(84 + 140 * warmth * (0.4 + 0.6 * lit));
        const blue = Math.round(24 + 130 * warmth * warmth * lit);
        context.fillStyle = `rgba(255,${green},${blue},${opacity.toFixed(3)})`;
        context.fillRect(across[column], down[column], size, size);
      }
    }
  }

  return {
    summits: [
      ...peaks.map((peak) => summitOf(peak, true)),
      ...hills
        .map((hill) => summitOf(hill, false))
        .filter((summit) => summit.x > 16 && summit.x < width - 16),
    ],
    paint,
  };
}
