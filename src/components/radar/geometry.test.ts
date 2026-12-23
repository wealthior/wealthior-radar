import { describe, expect, it } from 'vitest';
import { bearingOf, cardColumn, closest, dialPoints, liftLabels, POINT_SIZE } from './geometry';

describe('bearingOf', () => {
  it("counts degrees clockwise from twelve o'clock", () => {
    expect(bearingOf(0, -1)).toBeCloseTo(0);
    expect(bearingOf(1, 0)).toBeCloseTo(90);
    expect(bearingOf(0, 1)).toBeCloseTo(180);
    expect(bearingOf(-1, 0)).toBeCloseTo(270);
  });
});

describe('dialPoints', () => {
  const points = dialPoints(100, 7);
  const count = points.length / POINT_SIZE;

  it('keeps every point inside the dial', () => {
    for (let index = 0; index < count; index++) {
      expect(points[index * POINT_SIZE + 2]).toBeLessThan(100);
    }
  });

  it('spaces the points about evenly, so the field has one texture', () => {
    // An even field of points seven pixels apart holds about one point per 49 square pixels.
    expect(count).toBeGreaterThan((Math.PI * 100 ** 2) / 49 / 1.4);
    expect(count).toBeLessThan((Math.PI * 100 ** 2) / 49);
  });

  it('stores the bearing the beam compares against', () => {
    for (let index = 0; index < count; index += 37) {
      const angle = points[index * POINT_SIZE];
      expect(points[index * POINT_SIZE + 1]).toBeCloseTo(
        bearingOf(Math.cos(angle), Math.sin(angle)),
        3,
      );
    }
  });
});

describe('cardColumn', () => {
  it('orders the cards like their dots, so no two lines cross', () => {
    const slots = cardColumn(
      [
        { id: 1, y: 40 },
        { id: 2, y: -90 },
        { id: 3, y: 5 },
      ],
      500,
      200,
      58,
      12,
    );
    expect(slots.map((slot) => slot.id)).toEqual([2, 3, 1]);
    expect(slots.every((slot) => slot.x === 500)).toBe(true);
  });

  it('centres the column on the dial', () => {
    const slots = cardColumn(
      [
        { id: 1, y: 0 },
        { id: 2, y: 10 },
      ],
      0,
      200,
      58,
      12,
    );
    expect((slots[0].y + slots[1].y) / 2).toBe(200);
    expect(slots[1].y - slots[0].y).toBe(70);
  });
});

describe('liftLabels', () => {
  it('leaves labels alone that have room', () => {
    expect(
      liftLabels([
        { x: 100, y: 200, width: 80, height: 60 },
        { x: 300, y: 200, width: 80, height: 60 },
      ]),
    ).toEqual([0, 0]);
  });

  it('lifts a label clear of the one it would cover', () => {
    const [first, second] = liftLabels([
      { x: 100, y: 200, width: 80, height: 60 },
      { x: 150, y: 210, width: 80, height: 60 },
    ]);
    expect(first).toBe(0);
    expect(210 - second).toBeLessThanOrEqual(200 - 60);
  });
});

describe('closest', () => {
  const targets = [
    { x: 0, y: 0, radius: 5 },
    { x: 30, y: 0, radius: 5 },
  ];

  it('finds the nearest target within reach', () => {
    expect(closest(targets, 22, 0, 7)).toBe(1);
    expect(closest(targets, 4, 0, 7)).toBe(0);
  });

  it('reports nothing when the pointer is too far from every target', () => {
    expect(closest(targets, 15, 0, 7)).toBe(-1);
    expect(closest(targets, 13, 0, 20)).toBe(0);
  });
});
