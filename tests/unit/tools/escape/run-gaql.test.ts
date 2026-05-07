import { describe, it, expect, vi } from 'vitest';
import { runGaqlTool } from '../../../../src/tools/escape/run-gaql.js';
import { SchemaCache } from '../../../../src/schema-cache.js';

const fakeSchema: never = {
  $meta: { api_version: 'v24', synced_at: '2026-05-07T10:00:00Z', synced_from_customer_id: '0', field_count: 0 },
  resources: {
    campaign: [
      { name: 'campaign.id', category: 'ATTRIBUTE', data_type: 'INT64', selectable: true, filterable: true, sortable: true, is_repeated: false },
    ],
  },
} as never;

const fakeFactory = {
  get: vi.fn().mockReturnValue({
    query: vi.fn().mockResolvedValue([{ campaign: { id: '111' } }]),
  }),
};

describe('runGaqlTool', () => {
  it('exposes a read-only run_gaql tool', () => {
    const tool = runGaqlTool({ factory: fakeFactory as never, schemaCache: new SchemaCache(fakeSchema) });
    expect(tool.name).toBe('run_gaql');
    expect(tool.requiresWrites).toBe(false);
  });

  it('runs the supplied GAQL via Customer.query', async () => {
    const tool = runGaqlTool({ factory: fakeFactory as never, schemaCache: new SchemaCache(fakeSchema) });
    const result = await tool.handler({
      customer_id: '1234567890',
      query: 'SELECT campaign.id FROM campaign',
      format: 'json',
    }) as { success: boolean };
    expect(result.success).toBe(true);
  });
});
