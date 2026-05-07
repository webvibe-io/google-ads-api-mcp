import { describe, it, expect, vi } from 'vitest';
import { customerNegativeCriterionTools } from '../../../../src/tools/resources/customer-negative-criterion.js';

const queryMock = vi.fn().mockResolvedValue([
  { customer_negative_criterion: { id: '111', type: 'PLACEMENT' } },
]);
const removeMock = vi.fn().mockResolvedValue({ results: [] });
const fakeFactory = {
  get: vi.fn().mockReturnValue({
    query: queryMock,
    customerNegativeCriteria: {
      create: vi.fn().mockResolvedValue({ results: [] }),
      remove: removeMock,
    },
  }),
};

describe('customerNegativeCriterionTools', () => {
  it('returns one tool named "customer_negative_criterion" with requiresWrites=false', () => {
    const tools = customerNegativeCriterionTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    expect(tools).toHaveLength(1);
    expect(tools[0].name).toBe('customer_negative_criterion');
    expect(tools[0].requiresWrites).toBe(false);
  });

  it('handles list action via GAQL', async () => {
    const tools = customerNegativeCriterionTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    const result = await tools[0].handler({ action: 'list', customer_id: '1234567890', format: 'json' }) as { success: boolean };
    expect(result.success).toBe(true);
    expect(queryMock).toHaveBeenCalled();
  });

  it('handles remove action with dryRun=true by passing validate_only=true', async () => {
    const tools = customerNegativeCriterionTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    await tools[0].handler({
      action: 'remove',
      customer_id: '1234567890',
      resource_names: ['customers/1234567890/customerNegativeCriteria/111'],
      dryRun: true,
      format: 'json',
    });
    expect(removeMock).toHaveBeenCalledWith(
      ['customers/1234567890/customerNegativeCriteria/111'],
      { validate_only: true, partial_failure: true },
    );
  });
});
