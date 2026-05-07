import { describe, it, expect, vi } from 'vitest';
import { campaignBudgetTools } from '../../../../src/tools/resources/campaign-budget.js';

const queryMock = vi.fn().mockResolvedValue([
  { campaign_budget: { id: '111', name: 'Daily', amount_micros: '1000000' } },
]);
const updateMock = vi.fn().mockResolvedValue({ results: [{ resource_name: 'customers/1/campaignBudgets/111' }] });
const fakeFactory = {
  get: vi.fn().mockReturnValue({
    query: queryMock,
    campaignBudgets: {
      update: updateMock,
      create: vi.fn().mockResolvedValue({ results: [] }),
      remove: vi.fn().mockResolvedValue({ results: [] }),
    },
  }),
};

describe('campaignBudgetTools', () => {
  it('returns one tool named "campaign_budget" with requiresWrites=false', () => {
    const tools = campaignBudgetTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    expect(tools).toHaveLength(1);
    expect(tools[0].name).toBe('campaign_budget');
    expect(tools[0].requiresWrites).toBe(false);
  });

  it('handles list action via GAQL', async () => {
    const tools = campaignBudgetTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    const result = await tools[0].handler({ action: 'list', customer_id: '1234567890', format: 'json' }) as { success: boolean };
    expect(result.success).toBe(true);
    expect(queryMock).toHaveBeenCalled();
  });

  it('handles update action with dryRun=true by passing validate_only=true', async () => {
    const tools = campaignBudgetTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    await tools[0].handler({
      action: 'update',
      customer_id: '1234567890',
      operations: [{ resource_name: 'customers/1234567890/campaignBudgets/111', amount_micros: 2000000 }],
      dryRun: true,
      format: 'json',
    });
    expect(updateMock).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          resource_name: 'customers/1234567890/campaignBudgets/111',
        }),
      ]),
      { validate_only: true, partial_failure: true },
    );
  });
});
