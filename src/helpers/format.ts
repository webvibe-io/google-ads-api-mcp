export type OutputFormat = 'json' | 'table' | 'csv';

type Row = Record<string, unknown>;

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(rows: Row[]): string {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const headerLine = headers.join(',');
  const dataLines = rows.map((row) =>
    headers.map((h) => escapeCsvCell(row[h])).join(','),
  );
  return [headerLine, ...dataLines].join('\n');
}

function toTable(rows: Row[]): string {
  if (rows.length === 0) return '(no rows)';
  const headers = Object.keys(rows[0]);
  const widths = headers.map((h) =>
    Math.max(h.length, ...rows.map((r) => String(r[h] ?? '').length)),
  );
  const formatRow = (cells: string[]) =>
    cells.map((c, i) => c.padEnd(widths[i])).join(' | ');
  const headerLine = formatRow(headers);
  const separator = widths.map((w) => '-'.repeat(w)).join('-+-');
  const dataLines = rows.map((row) =>
    formatRow(headers.map((h) => String(row[h] ?? ''))),
  );
  return [headerLine, separator, ...dataLines].join('\n');
}

export function formatRows(rows: Row[], format: OutputFormat): string {
  switch (format) {
    case 'json':
      return JSON.stringify(rows, null, 2);
    case 'csv':
      return toCsv(rows);
    case 'table':
      return toTable(rows);
    default:
      throw new Error(`Unsupported format: ${String(format)}`);
  }
}
