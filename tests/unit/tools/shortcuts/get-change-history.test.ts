import { describe, it, expect, vi } from 'vitest';
import { getChangeHistoryTool } from '../../../../src/tools/shortcuts/get-change-history.js';

describe('getChangeHistoryTool', () => {
  it('returns change events', async () => {
    const fakeFactory = {
      get: vi.fn().mockReturnValue({
        query: vi.fn().mockResolvedValue([
          { change_event: { resource_name: 'customers/1/changeEvents/x' } },
        ]),
      }),
    };
    const tool = getChangeHistoryTool({ factory: fakeFactory as never });
    expect(tool.requiresWrites).toBe(false);
    expect(tool.name).toBe('get_change_history');
    const result = await tool.handler({
      customer_id: '1234567890',
      start_datetime: '2026-01-01',
      end_datetime: '2026-01-31',
      format: 'json',
    }) as { success: boolean };
    expect(result.success).toBe(true);
  });
});
