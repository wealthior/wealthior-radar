/** The topics the collector searches. The order is the order of the radar sectors. */
export const TOPICS = [
  { id: 'ai-agents', label: 'AI Agents' },
  { id: 'llm', label: 'LLMs' },
  { id: 'developer-tools', label: 'Dev Tools' },
  { id: 'react', label: 'React' },
  { id: 'self-hosted', label: 'Self-hosted' },
  { id: 'automation', label: 'Automation' },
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
