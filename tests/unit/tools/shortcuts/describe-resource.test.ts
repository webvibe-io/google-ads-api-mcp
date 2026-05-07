import { describe, it, expect } from 'vitest';
import { describeResourceTool } from '../../../../src/tools/shortcuts/describe-resource.js';

describe('describeResourceTool', () => {
  it('returns fields for a known resource', async () => {
    const fakeCache = {
      describeResource: (name: string) =>
        name === 'campaign'
          ? [{ name: 'campaign.id', category: 'ATTRIBUTE', selectable: true }]
          : null,
      selectableFields: () => [],
    };
    const tool = describeResourceTool({ schemaCache: fakeCache as never });
    expect(tool.requiresWrites).toBe(false);
    expect(tool.name).toBe('describe_resource');
    const result = (await tool.handler({
      resource_name: 'campaign',
      selectable_only: false,
      format: 'json',
    })) as { success: boolean; data: string };
    expect(result.success).toBe(true);
    expect(result.data).toContain('campaign.id');
  });

  it('returns NOT_FOUND for an unknown resource', async () => {
    const fakeCache = {
      describeResource: () => null,
      selectableFields: () => [],
    };
    const tool = describeResourceTool({ schemaCache: fakeCache as never });
    const result = (await tool.handler({
      resource_name: 'nope',
      selectable_only: false,
      format: 'json',
    })) as { success: boolean; error: { code: string } };
    expect(result.success).toBe(false);
    expect(result.error.code).toBe('NOT_FOUND');
  });
});
