import type { Project } from '../../domain/project';
import type { TopicId } from '../../domain/topics';

/**
 * Colour means topic, everywhere on the page. The six are light enough to
 * carry dark text when one of them fills a whole surface.
 */
export const TOPIC_COLOR: Record<TopicId, string> = {
  'ai-agents': '#55edba',
  llm: '#b69cff',
  'developer-tools': '#ffd166',
  react: '#5aa9ff',
  'self-hosted': '#ff8fa8',
  automation: '#cbe86b',
};

/** Ink of the page, used where a project has no topic. */
export const INK = '#f3f2ee';
/** The one accent: figures, the beam and the light behind the summits. */
export const EMBER = '#ff7a2f';
/** The dial of the radar. Dots are outlined in it so neighbours stay apart. */
export const DIAL = '#0c0d10';
export const LOSS = '#ff6b6b';

export const topicColor = (project: Pick<Project, 'topics'>) =>
  TOPIC_COLOR[project.topics[0]] ?? INK;

/** `#rrggbb` with an opacity, for the canvas. */
export function withAlpha(hex: string, alpha: number): string {
  const channel = (at: number) => Number.parseInt(hex.slice(at, at + 2), 16);
  return `rgba(${channel(1)},${channel(3)},${channel(5)},${alpha})`;
}
