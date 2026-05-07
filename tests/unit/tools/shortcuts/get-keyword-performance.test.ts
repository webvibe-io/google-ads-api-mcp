import { describe, it, expect, vi } from 'vitest';
import { getKeywordPerformanceTool } from '../../../../src/tools/shortcuts/get-keyword-performance.js';

describe('getKeywordPerformanceTool', () => {
  it('returns keyword performance rows', async () => {
    const fakeFactory = {
      get: vi.fn().mockReturnValue({
        query: vi.fn().mockResolvedValue([
          { ad_group_criterion: { keyword: { text: 'foo' } } },
        ]),
      }),
    };
    const tool = getKeywordPerformanceTool({ factory: fakeFactory as never });
    expect(tool.requiresWrites).toBe(false);
    expect(tool.name).toBe('get_keyword_performance');
    const result = await tool.handler({
      customer_id: '1234567890',
      start_date: '2026-01-01',
      end_date: '2026-01-31',
      format: 'json',
    }) as { success: boolean };
    expect(result.success).toBe(true);
  });
});
