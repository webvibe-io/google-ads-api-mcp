import { describe, it, expect, vi } from 'vitest';
import { conversionActionTools } from '../../../../src/tools/resources/conversion-action.js';

const queryMock = vi.fn().mockResolvedValue([
  { conversion_action: { id: '111', name: 'Purchase', status: 'ENABLED' } },
]);
const updateMock = vi.fn().mockResolvedValue({ results: [{ resource_name: 'customers/1/conversionActions/111' }] });
const fakeFactory = {
  get: vi.fn().mockReturnValue({
    query: queryMock,
    conversionActions: {
      update: updateMock,
      create: vi.fn().mockResolvedValue({ results: [] }),
      remove: vi.fn().mockResolvedValue({ results: [] }),
    },
  }),
};

describe('conversionActionTools', () => {
  it('returns one tool named "conversion_action" with requiresWrites=false', () => {
    const tools = conversionActionTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    expect(tools).toHaveLength(1);
    expect(tools[0].name).toBe('conversion_action');
    expect(tools[0].requiresWrites).toBe(false);
  });

  it('handles list action via GAQL', async () => {
    const tools = conversionActionTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    const result = await tools[0].handler({ action: 'list', customer_id: '1234567890', format: 'json' }) as { success: boolean };
    expect(result.success).toBe(true);
    expect(queryMock).toHaveBeenCalled();
  });

  it('handles update action with dryRun=true by passing validate_only=true', async () => {
    const tools = conversionActionTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    await tools[0].handler({
      action: 'update',
      customer_id: '1234567890',
      operations: [{ resource_name: 'customers/1234567890/conversionActions/111', name: 'Updated' }],
      dryRun: true,
      format: 'json',
    });
    expect(updateMock).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          resource_name: 'customers/1234567890/conversionActions/111',
        }),
      ]),
      { validate_only: true, partial_failure: true },
    );
  });
});
