import { describe, expect, it } from 'vitest';
import { project } from '../test/factories';
import { select } from './selection';

const sources = {
  tracked: [
    project({ id: 1, topics: ['cli', 'self-hosted'] }),
    project({ id: 2, topics: ['self-hosted'] }),
    project({ id: 3, topics: ['llm'] }),
  ],
  saved: [],
  found: [],
  xCounts: {},
};
const filters = { topic: '', language: '', query: '', ready: false } as const;
const topics = (selection: ReturnType<typeof select>) =>
  Object.fromEntries(selection.board.projects.map((item) => [item.id, item.topics]));

describe('select', () => {
  it('shows a project under every topic it carries, with the chosen one first', () => {
    const chosen = select(sources, 'discover', 1, { ...filters, topic: 'self-hosted' });
    expect(topics(chosen)).toEqual({ 1: ['self-hosted', 'cli'], 2: ['self-hosted'] });
  });

  it('keeps the most specific topic first when none is chosen', () => {
    expect(topics(select(sources, 'discover', 1, filters))[1]).toEqual(['cli', 'self-hosted']);
  });
});
