import { describe, expect, it } from 'vitest';
import { measured } from '../../test/factories';
import { layoutRadar } from './layout';

const TOPICS = [
  'ai-agents',
  'llm',
  'developer-tools',
  'react',
  'self-hosted',
  'automation',
] as const;

const sample = Array.from({ length: 60 }, (_, index) =>
  measured({
    id: 1000 + index * 37,
    topics: [TOPICS[index % 6]],
    stars: [200 + index * 50, 200 + index * 50 + index * index],
  }),
);

describe('layoutRadar', () => {
  it.each([1000, 620, 360])('keeps every dot inside the outer ring at %i px', (width) => {
    const chart = layoutRadar(sample, 'starDelta', width);
    expect(chart.dots).toHaveLength(60);
    for (const dot of chart.dots) {
      const fromCentre = Math.hypot(dot.x - chart.centerX, dot.y - chart.centerY);
      expect(fromCentre).toBeLessThanOrEqual(chart.outerRadius + 0.001);
    }
  });

  it('puts larger values farther from the centre', () => {
    const chart = layoutRadar(sample, 'starDelta', 800);
    const distances = chart.dots.map((dot) =>
      Math.hypot(dot.x - chart.centerX, dot.y - chart.centerY),
    );
    expect(distances).toEqual([...distances].sort((a, b) => b - a));
  });

  it('gives a project the same place on every visit', () => {
    expect(layoutRadar(sample, 'starDelta', 800)).toEqual(
      layoutRadar([...sample].reverse(), 'starDelta', 800),
    );
  });

  it('places each topic in its own sector', () => {
    const chart = layoutRadar(sample, 'starDelta', 800);
    for (const dot of chart.dots) {
      // Angle measured clockwise from twelve o'clock, as the sectors are drawn.
      const angle =
        (Math.atan2(dot.x - chart.centerX, chart.centerY - dot.y) + 2 * Math.PI) % (2 * Math.PI);
      expect(Math.floor(angle / (Math.PI / 3))).toBe(TOPICS.indexOf(dot.project.topics[0]));
    }
  });

  it('uses the full circle when a single topic is selected', () => {
    const chart = layoutRadar(sample, 'starDelta', 800, 'llm');
    expect(chart.singleTopic).toBe(true);
    expect(new Set(chart.sectorColors).size).toBe(1);
  });

  it('labels the leaders without letting labels overlap or leave the chart', () => {
    for (const width of [1000, 620, 360]) {
      const { callouts, height } = layoutRadar(sample, 'starDelta', width);
      expect(callouts.length).toBeGreaterThan(0);
      callouts.forEach((callout, index) => {
        expect(callout.box.x).toBeGreaterThanOrEqual(0);
        expect(callout.box.x + callout.box.width).toBeLessThanOrEqual(width);
        expect(callout.box.y).toBeGreaterThanOrEqual(0);
        expect(callout.box.y + callout.box.height).toBeLessThanOrEqual(height);
        for (const other of callouts.slice(index + 1)) {
          const sameSide = other.box.x === callout.box.x;
          if (sameSide)
            expect(Math.abs(other.box.y - callout.box.y)).toBeGreaterThanOrEqual(
              callout.box.height,
            );
        }
      });
    }
  });

  it('leaves out projects that have no value for the metric', () => {
    const chart = layoutRadar([...sample, measured({ id: 5, stars: [70] })], 'starDelta', 800);
    expect(chart.dots).toHaveLength(60);
  });
});
