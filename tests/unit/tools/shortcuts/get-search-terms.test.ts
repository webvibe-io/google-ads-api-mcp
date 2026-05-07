import { describe, it, expect, vi } from 'vitest';
import { getSearchTermsTool } from '../../../../src/tools/shortcuts/get-search-terms.js';

describe('getSearchTermsTool', () => {
  it('returns search term rows', async () => {
    const fakeFactory = {
      get: vi.fn().mockReturnValue({
        query: vi.fn().mockResolvedValue([
          { search_term_view: { search_term: 'foo' } },
        ]),
      }),
    };
    const tool = getSearchTermsTool({ factory: fakeFactory as never });
    expect(tool.requiresWrites).toBe(false);
    expect(tool.name).toBe('get_search_terms');
    const result = await tool.handler({
      customer_id: '1234567890',
      start_date: '2026-01-01',
      end_date: '2026-01-31',
      format: 'json',
    }) as { success: boolean };
    expect(result.success).toBe(true);
  });
});
