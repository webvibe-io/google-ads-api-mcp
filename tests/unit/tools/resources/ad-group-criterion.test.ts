import { describe, it, expect, vi } from 'vitest';
import { adGroupCriterionTools } from '../../../../src/tools/resources/ad-group-criterion.js';

const queryMock = vi.fn().mockResolvedValue([
  { ad_group_criterion: { criterion_id: '111', status: 'ENABLED' } },
]);
const updateMock = vi.fn().mockResolvedValue({ results: [{ resource_name: 'customers/1/adGroupCriteria/111~222' }] });
const fakeFactory = {
  get: vi.fn().mockReturnValue({
    query: queryMock,
    adGroupCriteria: {
      update: updateMock,
      create: vi.fn().mockResolvedValue({ results: [] }),
      remove: vi.fn().mockResolvedValue({ results: [] }),
    },
  }),
};

describe('adGroupCriterionTools', () => {
  it('returns one tool named "ad_group_criterion" with requiresWrites=false', () => {
    const tools = adGroupCriterionTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    expect(tools).toHaveLength(1);
    expect(tools[0].name).toBe('ad_group_criterion');
    expect(tools[0].requiresWrites).toBe(false);
  });

  it('handles list action via GAQL', async () => {
    const tools = adGroupCriterionTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    const result = await tools[0].handler({ action: 'list', customer_id: '1234567890', format: 'json' }) as { success: boolean };
    expect(result.success).toBe(true);
    expect(queryMock).toHaveBeenCalled();
  });

  it('handles pause action with dryRun=true by passing validate_only=true', async () => {
    const tools = adGroupCriterionTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    await tools[0].handler({
      action: 'pause',
      customer_id: '1234567890',
      resource_names: ['customers/1234567890/adGroupCriteria/111~222'],
      dryRun: true,
      format: 'json',
    });
    expect(updateMock).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          resource_name: 'customers/1234567890/adGroupCriteria/111~222',
          status: 'PAUSED',
        }),
      ]),
      { validate_only: true, partial_failure: true },
    );
  });
});
