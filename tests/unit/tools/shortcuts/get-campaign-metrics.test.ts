import { describe, it, expect, vi } from 'vitest';
import { getCampaignMetricsTool } from '../../../../src/tools/shortcuts/get-campaign-metrics.js';

describe('getCampaignMetricsTool', () => {
  it('returns aggregated campaign metrics', async () => {
    const fakeFactory = {
      get: vi.fn().mockReturnValue({
        query: vi.fn().mockResolvedValue([
          { campaign: { id: '111', name: 'C1' }, metrics: { impressions: 100, clicks: 10 } },
        ]),
      }),
    };
    const tool = getCampaignMetricsTool({ factory: fakeFactory as never });
    expect(tool.requiresWrites).toBe(false);
    expect(tool.name).toBe('get_campaign_metrics');
    const result = await tool.handler({
      customer_id: '1234567890',
      start_date: '2026-01-01',
      end_date: '2026-01-31',
      format: 'json',
    }) as { success: boolean };
    expect(result.success).toBe(true);
  });
});
