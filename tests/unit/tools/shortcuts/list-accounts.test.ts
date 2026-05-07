import { describe, it, expect, vi } from 'vitest';
import { listAccountsTool } from '../../../../src/tools/shortcuts/list-accounts.js';

describe('listAccountsTool', () => {
  it('returns accessible customer ids', async () => {
    const fakeFactory = {
      get: vi.fn().mockReturnValue({
        listAccessibleCustomers: vi.fn().mockResolvedValue({
          resource_names: ['customers/1234567890', 'customers/9876543210'],
        }),
      }),
    };
    const tool = listAccountsTool({ factory: fakeFactory as never });
    expect(tool.requiresWrites).toBe(false);
    expect(tool.name).toBe('list_accounts');
    const result = await tool.handler({ format: 'json' }) as { success: boolean; data: string };
    expect(result.success).toBe(true);
    expect(result.data).toContain('1234567890');
  });
});
