import { describe, expect, it } from 'vitest';
import { measured } from '../../test/factories';
import { layoutRadar, PLATE } from './layout';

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
    expect(chart.sectors).toEqual([]);
    expect(chart.dots).toHaveLength(60);
  });

  it('names the six sectors in the order of the topics', () => {
    const chart = layoutRadar(sample, 'starDelta', 800);
    expect(chart.sectors.map((sector) => sector.topic)).toEqual([...TOPICS]);
    chart.sectors.forEach((sector) => {
      expect(sector.to - sector.from).toBeCloseTo(Math.PI / 3);
    });
  });

  it('draws rings at zero and at powers of ten up to the largest value', () => {
    // The sample gains up to 59 * 59 = 3481 stars.
    const chart = layoutRadar(sample, 'starDelta', 1000);
    expect(chart.rings.map((ring) => ring.value)).toEqual([0, 10, 100, 1000]);
    const radii = chart.rings.map((ring) => ring.radius);
    expect(radii).toEqual([...radii].sort((a, b) => a - b));
    expect(radii.at(-1)).toBeLessThanOrEqual(chart.outerRadius);
  });

  it('still shows a scale when the values are small', () => {
    const few = [1, 2, 6].map((gain, index) =>
      measured({ id: 5000 + index, stars: [100, 100 + gain] }),
    );
    const values = layoutRadar(few, 'starDelta', 1000).rings.map((ring) => ring.value);
    expect(values[0]).toBe(0);
    expect(values.length).toBeGreaterThan(1);
    expect(Math.max(...values)).toBeLessThanOrEqual(6);
  });

  it('leaves the names to the ranking on a phone', () => {
    expect(layoutRadar(sample, 'starDelta', 360).plates).toEqual([]);
  });

  it('puts a name plate beside each leader without overlap and inside the chart', () => {
    for (const width of [1000, 620]) {
      const { plates, dots, height } = layoutRadar(sample, 'starDelta', width);
      expect(plates.map((plate) => plate.project.id)).toEqual(
        dots.slice(0, plates.length).map((dot) => dot.project.id),
      );
      expect(plates.length).toBeGreaterThan(0);
      plates.forEach((plate, index) => {
        const left = plate.side === 'right' ? plate.anchorX : plate.anchorX - PLATE.width;
        expect(left).toBeGreaterThanOrEqual(0);
        expect(left + PLATE.width).toBeLessThanOrEqual(width);
        expect(plate.top).toBeGreaterThanOrEqual(0);
        expect(plate.top + PLATE.height).toBeLessThanOrEqual(height);
        for (const other of plates.slice(index + 1)) {
          if (other.side === plate.side)
            expect(Math.abs(other.top - plate.top)).toBeGreaterThanOrEqual(PLATE.height);
        }
      });
    }
  });

  it('keeps the disc within the height it is given', () => {
    expect(layoutRadar(sample, 'starDelta', 900, '', 500).height).toBe(500);
    expect(layoutRadar(sample, 'starDelta', 900, '', 200).height).toBe(420);
  });

  it('leaves out projects that have no value for the metric', () => {
    const chart = layoutRadar([...sample, measured({ id: 5, stars: [70] })], 'starDelta', 800);
    expect(chart.dots).toHaveLength(60);
  });
});
