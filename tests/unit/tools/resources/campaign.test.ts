import { describe, it, expect, vi } from 'vitest';
import { campaignTools } from '../../../../src/tools/resources/campaign.js';

const queryMock = vi.fn().mockResolvedValue([
  { campaign: { id: '111', name: 'Brand', status: 'ENABLED' } },
]);
const updateMock = vi.fn().mockResolvedValue({ results: [{ resource_name: 'customers/1/campaigns/111' }] });
const fakeFactory = {
  get: vi.fn().mockReturnValue({
    query: queryMock,
    campaigns: {
      update: updateMock,
      create: vi.fn().mockResolvedValue({ results: [] }),
      remove: vi.fn().mockResolvedValue({ results: [] }),
    },
  }),
};

describe('campaignTools', () => {
  it('returns one tool named "campaign" with requiresWrites=false', () => {
    const tools = campaignTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    expect(tools).toHaveLength(1);
    expect(tools[0].name).toBe('campaign');
    expect(tools[0].requiresWrites).toBe(false);
  });

  it('handles list action via GAQL', async () => {
    const tools = campaignTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    const result = await tools[0].handler({ action: 'list', customer_id: '1234567890', format: 'json' }) as { success: boolean };
    expect(result.success).toBe(true);
    expect(queryMock).toHaveBeenCalled();
  });

  it('handles pause action with dryRun=true by passing validate_only=true', async () => {
    const tools = campaignTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    await tools[0].handler({
      action: 'pause',
      customer_id: '1234567890',
      resource_names: ['customers/1234567890/campaigns/111'],
      dryRun: true,
      format: 'json',
    });
    expect(updateMock).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          resource_name: 'customers/1234567890/campaigns/111',
          status: 'PAUSED',
        }),
      ]),
      { validate_only: true, partial_failure: true },
    );
  });
});
