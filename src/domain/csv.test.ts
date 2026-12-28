import { describe, expect, it } from 'vitest';
import { measured, NOW } from '../test/factories';
import { quoteCell, toCsv } from './csv';

describe('toCsv', () => {
  it('writes one quoted row per project', () => {
    const [header, row] = toCsv([measured({ stars: [100, 96] }, 1)], {}).split('\r\n');
    expect(header.split(',')).toHaveLength(10);
    expect(row).toContain('"owner/project-1"');
    expect(row).toContain(`"${new Date(NOW * 1000).toISOString()}"`);
    expect(row).toContain('"96","10"');
    expect(row).toContain('"-4"');
  });

  it('leaves out descriptions, which are other people’s text', () => {
    expect(
      toCsv([measured({ description: '=HYPERLINK("https://example.com")' })], {}),
    ).not.toContain('HYPERLINK');
  });

  it('keeps empty cells for values that were not measured', () => {
    expect(toCsv([measured({ stars: [5] })], {}).split('\r\n')[1]).toContain('"","","","",""');
  });
});

describe('quoteCell', () => {
  it('stops spreadsheets from running a cell as a formula', () => {
    expect(quoteCell('=1+1')).toBe(`"'=1+1"`);
    expect(quoteCell('@SUM(A1)')).toBe(`"'@SUM(A1)"`);
    expect(quoteCell('-cmd')).toBe(`"'-cmd"`);
    // Starts like a number, but is a formula.
    expect(quoteCell('-1+SUM(A1)')).toBe(`"'-1+SUM(A1)"`);
    expect(quoteCell('+1/x')).toBe(`"'+1/x"`);
  });

  it('leaves signed numbers and ordinary text alone', () => {
    expect(quoteCell(-4)).toBe('"-4"');
    expect(quoteCell('+12')).toBe('"+12"');
    expect(quoteCell('say "hi"')).toBe('"say ""hi"""');
    expect(quoteCell(null)).toBe('""');
  });
});
