import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

/**
 * The site promises that it never talks to the X API and never handles a
 * token. This keeps the promise from being broken by accident.
 */
it('contains no call to the X API and no credential handling', () => {
  const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter(
    (file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file),
  );
  expect(files.length).toBeGreaterThan(20);
  const offending = files.filter((file) =>
    /https?:\/\/api\.x\.com|authorization\s*:/i.test(readFileSync(join('src', file), 'utf8')),
  );
  expect(offending).toEqual([]);
});
