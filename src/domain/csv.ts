import type { MeasuredProject, XCounts } from './metrics';

const HEADER =
  'repo,stamp_utc,stars,forks,baseline_utc,net_stars,net_forks,x_start_utc,x_7d_posts,hn_link_stories';

const utc = (seconds: number) => new Date(seconds * 1000).toISOString();

/**
 * Quote a cell. A leading =, +, -, @, tab or carriage return would make a
 * spreadsheet evaluate the cell as a formula, so those get an apostrophe in
 * front, unless the cell is simply a signed number.
 */
export function quoteCell(value: unknown): string {
  const raw = String(value ?? '');
  const safe = /^[@=+\-\t\r]/.test(raw) && !/^[+-]\d+(\.\d+)?$/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

/** Export the visible rows. Descriptions are left out: they are other people's text. */
export function toCsv(projects: readonly MeasuredProject[], xCounts: XCounts): string {
  const rows = projects.map((project) =>
    [
      project.name,
      utc(project.observedAt),
      project.stars,
      project.forks,
      project.baseline ? utc(project.baseline[0]) : '',
      project.starDelta,
      project.forkDelta,
      xCounts[project.name]?.start,
      project.xPosts,
      project.stories.length,
    ]
      .map(quoteCell)
      .join(','),
  );
  return [HEADER, ...rows].join('\r\n');
}
