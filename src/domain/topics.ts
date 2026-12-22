/** The topics the collector searches. The order is the order of the radar sectors. */
export const TOPICS = [
  { id: 'ai-agents', label: 'AI Agents', color: '#53e9bd' },
  { id: 'llm', label: 'LLMs', color: '#ae99ff' },
  { id: 'developer-tools', label: 'Dev Tools', color: '#ffb365' },
  { id: 'react', label: 'React', color: '#64bafa' },
  { id: 'self-hosted', label: 'Self-hosted', color: '#f58da8' },
  { id: 'automation', label: 'Automation', color: '#b5d96f' },
] as const;

export type TopicId = (typeof TOPICS)[number]['id'];

export function isTopicId(value: unknown): value is TopicId {
  return TOPICS.some((topic) => topic.id === value);
}

/** Position of a topic on the radar. Projects without a topic share the first sector. */
export function topicIndex(id: TopicId | undefined): number {
  return Math.max(
    0,
    TOPICS.findIndex((topic) => topic.id === id),
  );
}

export function topicColor(id: TopicId | undefined): string {
  return TOPICS[topicIndex(id)].color;
}
