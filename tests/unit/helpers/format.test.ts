import { describe, it, expect } from 'vitest';
import { formatRows, type OutputFormat } from '../../../src/helpers/format.js';

const sample = [
  { id: 1, name: 'Alpha', cost: 100.5 },
  { id: 2, name: 'Beta', cost: 200 },
];

describe('formatRows', () => {
  it('formats as JSON by default', () => {
    const out = formatRows(sample, 'json');
    expect(JSON.parse(out)).toEqual(sample);
  });

  it('formats as CSV with header row', () => {
    const out = formatRows(sample, 'csv');
    const lines = out.trim().split('\n');
    expect(lines[0]).toBe('id,name,cost');
    expect(lines[1]).toBe('1,Alpha,100.5');
    expect(lines[2]).toBe('2,Beta,200');
  });

  it('escapes CSV values with commas and quotes', () => {
    const out = formatRows(
      [{ name: 'Hello, "World"', value: 'plain' }],
      'csv',
    );
    expect(out).toContain('"Hello, ""World""",plain');
  });

  it('formats as ASCII table with column alignment', () => {
    const out = formatRows(sample, 'table');
    expect(out).toContain('id');
    expect(out).toContain('name');
    expect(out).toContain('Alpha');
    expect(out.split('\n').length).toBeGreaterThanOrEqual(4);
  });

  it('handles empty input', () => {
    expect(formatRows([], 'json')).toBe('[]');
    expect(formatRows([], 'csv')).toBe('');
    expect(formatRows([], 'table')).toBe('(no rows)');
  });

  it('rejects unknown formats', () => {
    expect(() => formatRows(sample, 'xml' as OutputFormat)).toThrow(/format/);
  });
});
