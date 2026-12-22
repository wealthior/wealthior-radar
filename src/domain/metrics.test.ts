import { describe, expect, it } from 'vitest';
import { measured, NOW, project } from '../test/factories';
import { BASELINE_TOLERANCE, DAY, findBaseline, measure, shareBaseline } from './metrics';

describe('findBaseline', () => {
  it('has nothing to compare a single observation with', () => {
    expect(findBaseline([[NOW, 5, 0]], 'all')).toBeNull();
    expect(measure(project({ stars: [5] }), 'all').starDelta).toBeNull();
  });

  it('takes the oldest observation for the whole period', () => {
    expect(findBaseline(project({ stars: [1, 2, 3] }).history, 'all')?.[1]).toBe(1);
  });

  it('accepts an observation near the start of the window', () => {
    const late = NOW - DAY + BASELINE_TOLERANCE;
    expect(
      findBaseline(
        [
          [late, 10, 0],
          [NOW, 13, 0],
        ],
        1,
      ),
    ).toEqual([late, 10, 0]);
  });

  it('reports no baseline rather than stretching the window', () => {
    const tooLate = NOW - DAY + BASELINE_TOLERANCE + 1;
    expect(
      findBaseline(
        [
          [tooLate, 10, 0],
          [NOW, 13, 0],
        ],
        1,
      ),
    ).toBeNull();
    expect(findBaseline(project({ stars: [1, 2] }).history, 7)).toBeNull();
  });

  it('never uses the latest observation as its own baseline', () => {
    expect(
      findBaseline(
        [
          [NOW - 8 * DAY, 1, 0],
          [NOW, 2, 0],
        ],
        1,
      ),
    ).toBeNull();
  });
});

describe('measure', () => {
  it('counts unstars as a loss', () => {
    const result = measure(project({ stars: [100, 96] }), 1);
    expect(result).toMatchObject({ stars: 96, starDelta: -4, growthPercent: -4, forkDelta: 0 });
  });

  it('has no growth rate from zero stars', () => {
    expect(measure(project({ stars: [0, 12] }), 1)).toMatchObject({
      starDelta: 12,
      growthPercent: null,
    });
  });

  it('keeps "not measured on X" apart from "no posts on X"', () => {
    const item = project();
    expect(measure(item, 1).xPosts).toBeNull();
    const week = { start: '2026-12-01', days: [0, 0, 0, 0, 0, 0, 0] };
    expect(measure(item, 1, { [item.name]: week }).xPosts).toBe(0);
  });

  it('adds up Hacker News points', () => {
    const stories = [
      { id: '1', points: 5, comments: 0, time: NOW },
      { id: '2', points: 8, comments: 0, time: NOW },
    ];
    expect(measure(project({ stories }), 1).hnPoints).toBe(13);
  });
});

describe('shareBaseline', () => {
  it('holds for two projects measured over the same period', () => {
    expect(shareBaseline(measured({ id: 1 }), measured({ id: 2 }))).toBe(true);
  });

  it('fails when one was first seen later', () => {
    expect(
      shareBaseline(measured({ id: 1, stars: [1, 2, 3] }), measured({ id: 2, stars: [1, 2] })),
    ).toBe(false);
    expect(shareBaseline(measured({ id: 1 }), measured({ id: 2, stars: [5] }))).toBe(false);
  });
});
