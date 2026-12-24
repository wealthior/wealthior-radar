import { describe, expect, it } from 'vitest';
import { type Model, showRange, visibleLayers } from './paint';
import type { Terrain } from './terrain';

const terrain = (): Terrain => ({ summits: [], paint: () => {} });
const range = () => ({}) as HTMLCanvasElement;
const model = (mix: number) =>
  ({ mix, rise: 1, terrain: terrain(), range: range(), previousRange: null }) as unknown as Model;

describe('showRange', () => {
  it('stays with the mountains when the ranking changes', () => {
    const state = model(1);
    const before = state.range;
    showRange(state, { terrain: terrain(), range: range() }, true);
    expect(visibleLayers(state)).toEqual({ radar: false, range: true, travel: false });
    expect(state.rise).toBe(0);
    expect(state.previousRange).toBe(before);
  });

  it('swaps in place when only the size changes', () => {
    const state = model(1);
    showRange(state, { terrain: terrain(), range: range() }, false);
    expect(state).toMatchObject({ mix: 1, rise: 1, previousRange: null });
  });

  it('leaves the way from the radar to the mountains to the view change', () => {
    const state = model(0);
    showRange(state, { terrain: terrain(), range: range() }, true);
    expect(state).toMatchObject({ mix: 0, rise: 1, previousRange: null });
    expect(visibleLayers(state)).toEqual({ radar: true, range: false, travel: false });
  });
});
