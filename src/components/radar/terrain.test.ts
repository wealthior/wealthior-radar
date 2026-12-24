import { describe, expect, it } from 'vitest';
import { measured } from '../../test/factories';
import { createTerrain } from './terrain';

const WIDTH = 1200;
const HEIGHT = 520;
const gains = [1000, 800, 500, 250, 100, 60, 40, 20];
const projects = gains.map((gain, index) =>
  measured({ id: index + 1, name: `owner/project-${index + 1}`, stars: [5000, 5000 + gain] }),
);

describe('createTerrain', () => {
  const terrain = createTerrain(projects, 'starDelta', WIDTH, HEIGHT, true, 156);
  const peaks = terrain.summits.filter((summit) => summit.peak);
  const peakOf = (id: number) => peaks.find((summit) => summit.id === id);

  it('gives the five leaders a summit and puts the first in the middle', () => {
    expect(peaks).toHaveLength(5);
    expect(peaks[2].id).toBe(1);
    expect(peaks[2].leader).toBe(true);
    expect(peaks.filter((summit) => summit.leader)).toHaveLength(1);
    expect(peaks[2].x).toBeCloseTo(WIDTH / 2);
  });

  it('keeps the heights of the summits in proportion to their values', () => {
    // All summits stand on one ridge, so a difference in height is a difference in value.
    const y = (id: number) => peakOf(id)?.y ?? 0;
    expect([1, 2, 3, 4, 5].map(y)).toEqual([1, 2, 3, 4, 5].map(y).sort((a, b) => a - b));
    // 200 stars lie between first and second place, 300 between second and third,
    // 250 between third and fourth.
    expect((y(3) - y(2)) / (y(2) - y(1))).toBeCloseTo(300 / 200, 0);
    expect((y(4) - y(3)) / (y(3) - y(2))).toBeCloseTo(250 / 300, 0);
  });

  it('leaves room above the leader for its label', () => {
    expect(peakOf(1)?.y).toBeGreaterThan(140);
  });

  it('turns the next projects into foothills that stay on screen', () => {
    const hills = terrain.summits.filter((summit) => !summit.peak);
    expect(hills.length).toBeGreaterThan(0);
    expect(hills.length).toBeLessThanOrEqual(3);
    for (const hill of hills) {
      expect(hill.x).toBeGreaterThan(0);
      expect(hill.x).toBeLessThan(WIDTH);
    }
  });

  it('is the same on every visit', () => {
    const again = createTerrain(projects, 'starDelta', WIDTH, HEIGHT, true, 156);
    expect(again.summits).toEqual(terrain.summits);
  });

  it('spreads fewer than five projects evenly along the ridge', () => {
    const few = createTerrain(projects.slice(0, 2), 'starDelta', WIDTH, HEIGHT, true, 156);
    expect(
      few.summits.filter((summit) => summit.peak).map((summit) => Math.round(summit.x)),
    ).toEqual([400, 800]);
  });
});
