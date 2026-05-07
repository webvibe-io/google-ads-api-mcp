import { describe, it, expect, vi } from 'vitest';
import { keywordPlanIdeasTool } from '../../../../src/tools/shortcuts/keyword-plan-ideas.js';

describe('keywordPlanIdeasTool', () => {
  it('returns keyword ideas', async () => {
    const fakeFactory = {
      get: vi.fn().mockReturnValue({
        keywordPlanIdeas: {
          generateKeywordIdeas: vi.fn().mockResolvedValue([
            { text: 'red shoes', keyword_idea_metrics: { avg_monthly_searches: 1000 } },
          ]),
        },
      }),
    };
    const tool = keywordPlanIdeasTool({ factory: fakeFactory as never });
    expect(tool.requiresWrites).toBe(false);
    expect(tool.name).toBe('keyword_plan_ideas');
    const result = await tool.handler({
      customer_id: '1234567890',
      keywords: ['shoes'],
      language_id: '1000',
      geo_target_ids: ['2840'],
      format: 'json',
    }) as { success: boolean };
    expect(result.success).toBe(true);
  });
});
