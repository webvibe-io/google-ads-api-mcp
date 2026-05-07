import { describe, it, expect, vi } from 'vitest';
import { campaignCriterionTools } from '../../../../src/tools/resources/campaign-criterion.js';

const queryMock = vi.fn().mockResolvedValue([
  { campaign_criterion: { criterion_id: '111', status: 'ENABLED' } },
]);
const updateMock = vi.fn().mockResolvedValue({ results: [{ resource_name: 'customers/1/campaignCriteria/111~222' }] });
const fakeFactory = {
  get: vi.fn().mockReturnValue({
    query: queryMock,
    campaignCriteria: {
      update: updateMock,
      create: vi.fn().mockResolvedValue({ results: [] }),
      remove: vi.fn().mockResolvedValue({ results: [] }),
    },
  }),
};

describe('campaignCriterionTools', () => {
  it('returns one tool named "campaign_criterion" with requiresWrites=false', () => {
    const tools = campaignCriterionTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    expect(tools).toHaveLength(1);
    expect(tools[0].name).toBe('campaign_criterion');
    expect(tools[0].requiresWrites).toBe(false);
  });

  it('handles list action via GAQL', async () => {
    const tools = campaignCriterionTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    const result = await tools[0].handler({ action: 'list', customer_id: '1234567890', format: 'json' }) as { success: boolean };
    expect(result.success).toBe(true);
    expect(queryMock).toHaveBeenCalled();
  });

  it('handles update action with dryRun=true by passing validate_only=true', async () => {
    const tools = campaignCriterionTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    await tools[0].handler({
      action: 'update',
      customer_id: '1234567890',
      operations: [{ resource_name: 'customers/1234567890/campaignCriteria/111~222', negative: true }],
      dryRun: true,
      format: 'json',
    });
    expect(updateMock).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          resource_name: 'customers/1234567890/campaignCriteria/111~222',
        }),
      ]),
      { validate_only: true, partial_failure: true },
    );
  });
});
