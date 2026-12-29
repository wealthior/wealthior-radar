/** The rules of `collector/radar/quality.py`, under the names they have in the feed. */
export const EXCLUSION_RULES = ['no-forks', 'few-forks', 'search-topics', 'abuse'] as const;
export type ExclusionRule = (typeof EXCLUSION_RULES)[number];

export const isExclusionRule = (value: unknown): value is ExclusionRule =>
  EXCLUSION_RULES.some((rule) => rule === value);

/** A repository the daily search found and a rule kept out of the sample. */
export interface Exclusion {
  id: number;
  /** `owner/repository` */
  name: string;
  /** When the collector last read it, in Unix seconds. The counters are from then. */
  checkedAt: number;
  stars: number;
  forks: number;
  /** Never empty. `found` holds the topics or the words that triggered the rule, if any did. */
  reasons: { rule: ExclusionRule; found: string }[];
}
