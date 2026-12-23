import { describe, expect, it } from 'vitest';
import { measured } from '../../test/factories';
import { layoutDisc } from './layout';
import { columnAt, columnsFor, FLATTENING, footprints, project } from './scene';

const camera = { centerX: 500, centerY: 400, yaw: 0 };
const disc = layoutDisc(
  [10, 200, 4000].map((gain, index) => measured({ id: 70 + index, stars: [1000, 1000 + gain] })),
  'starDelta',
  300,
);
const columns = columnsFor(disc.dots, disc.radius);

describe('project', () => {
  it('flattens the disc and keeps heights upright', () => {
    expect(project(camera, 100, 0)).toMatchObject({ x: 600, y: 400 });
    expect(project(camera, 0, 100).y).toBeCloseTo(400 + 100 * FLATTENING);
    expect(project(camera, 0, 0, 50).y).toBeLessThan(400);
    expect(project(camera, 0, 0, 50).x).toBe(500);
  });

  it('turns the disc around its axis', () => {
    const quarter = project({ ...camera, yaw: Math.PI / 2 }, 100, 0);
    expect(quarter.x).toBeCloseTo(500);
    expect(quarter.depth).toBeCloseTo(100);
  });
});

describe('columnsFor', () => {
  it('makes the column of the largest value the tallest', () => {
    const heights = columns.map((column) => column.height);
    expect(heights).toEqual([...heights].sort((a, b) => b - a));
    expect(heights[0]).toBeLessThan(disc.radius);
  });
});

describe('footprints', () => {
  it('orders columns from the farthest to the nearest', () => {
    const depths = footprints(columns, camera).map((print) => print.depth);
    expect(depths).toEqual([...depths].sort((a, b) => a - b));
  });

  it('lets columns rise from the disc', () => {
    const flat = footprints(columns, camera, () => 0);
    for (const print of flat) expect(print.topY).toBeCloseTo(print.baseY);
  });
});

describe('columnAt', () => {
  const ordered = footprints(columns, camera);

  it('finds a column from any point of its outline', () => {
    for (const print of ordered) {
      const middle = (print.topY + print.baseY) / 2;
      expect(columnAt(ordered, print.baseX, middle)).toBe(print);
      expect(columnAt(ordered, print.baseX, print.topY)).toBe(print);
    }
  });

  it('finds nothing beside the columns', () => {
    expect(columnAt(ordered, 5, 5)).toBeUndefined();
  });
});
