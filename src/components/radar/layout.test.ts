import { describe, expect, it } from 'vitest';
import { measured } from '../../test/factories';
import { layoutDisc } from './layout';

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

describe('layoutDisc', () => {
  it.each([400, 250, 120])('keeps every project on a disc of radius %i', (radius) => {
    const disc = layoutDisc(sample, 'starDelta', radius);
    expect(disc.dots).toHaveLength(60);
    for (const dot of disc.dots) expect(Math.hypot(dot.x, dot.y)).toBeLessThanOrEqual(radius);
  });

  it('puts larger values farther from the centre', () => {
    const distances = layoutDisc(sample, 'starDelta', 400).dots.map((dot) =>
      Math.hypot(dot.x, dot.y),
    );
    expect(distances).toEqual([...distances].sort((a, b) => b - a));
  });

  it('rates each value as a share of the largest', () => {
    const { dots } = layoutDisc(sample, 'starDelta', 400);
    expect(dots[0].share).toBe(1);
    expect(dots[1].share).toBeCloseTo((58 * 58) / (59 * 59));
    expect(dots.at(-1)?.share).toBe(0);
  });

  it('gives a project the same place on every visit', () => {
    expect(layoutDisc(sample, 'starDelta', 400)).toEqual(
      layoutDisc([...sample].reverse(), 'starDelta', 400),
    );
  });

  it('places each topic in its own sector', () => {
    for (const dot of layoutDisc(sample, 'starDelta', 400).dots) {
      // Angle measured clockwise from twelve o'clock, as the sectors are laid out.
      const angle = (Math.atan2(dot.x, -dot.y) + 2 * Math.PI) % (2 * Math.PI);
      expect(Math.floor(angle / (Math.PI / 3))).toBe(TOPICS.indexOf(dot.project.topics[0]));
    }
  });

  it('uses the full circle when a single topic is selected', () => {
    const disc = layoutDisc(sample, 'starDelta', 400, 'llm');
    expect(disc.sectors).toEqual([]);
    expect(disc.dots).toHaveLength(60);
  });

  it('names the six sectors in the order of the topics', () => {
    const disc = layoutDisc(sample, 'starDelta', 400);
    expect(disc.sectors.map((sector) => sector.topic)).toEqual([...TOPICS]);
    for (const sector of disc.sectors) expect(sector.to - sector.from).toBeCloseTo(Math.PI / 3);
  });

  it('draws rings at zero and at powers of ten up to the largest value', () => {
    // The sample gains up to 59 * 59 = 3481 stars.
    const disc = layoutDisc(sample, 'starDelta', 450);
    expect(disc.rings.map((ring) => ring.value)).toEqual([0, 10, 100, 1000]);
    const radii = disc.rings.map((ring) => ring.radius);
    expect(radii).toEqual([...radii].sort((a, b) => a - b));
    expect(radii.at(-1)).toBeLessThanOrEqual(450);
  });

  it('still shows a scale when the values are small', () => {
    const few = [1, 2, 6].map((gain, index) =>
      measured({ id: 5000 + index, stars: [100, 100 + gain] }),
    );
    const values = layoutDisc(few, 'starDelta', 450).rings.map((ring) => ring.value);
    expect(values[0]).toBe(0);
    expect(values.length).toBeGreaterThan(1);
    expect(Math.max(...values)).toBeLessThanOrEqual(6);
  });

  it('leaves out projects that have no value for the metric', () => {
    const disc = layoutDisc([...sample, measured({ id: 5, stars: [70] })], 'starDelta', 400);
    expect(disc.dots).toHaveLength(60);
  });
});
