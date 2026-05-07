import { describe, it, expect, vi } from 'vitest';
import { assetGroupTools } from '../../../../src/tools/resources/asset-group.js';

const queryMock = vi.fn().mockResolvedValue([
  { asset_group: { id: '111', name: 'AG1', status: 'ENABLED' } },
]);
const updateMock = vi.fn().mockResolvedValue({ results: [{ resource_name: 'customers/1/assetGroups/111' }] });
const fakeFactory = {
  get: vi.fn().mockReturnValue({
    query: queryMock,
    assetGroups: {
      update: updateMock,
      create: vi.fn().mockResolvedValue({ results: [] }),
      remove: vi.fn().mockResolvedValue({ results: [] }),
    },
  }),
};

describe('assetGroupTools', () => {
  it('returns one tool named "asset_group" with requiresWrites=false', () => {
    const tools = assetGroupTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    expect(tools).toHaveLength(1);
    expect(tools[0].name).toBe('asset_group');
    expect(tools[0].requiresWrites).toBe(false);
  });

  it('handles list action via GAQL', async () => {
    const tools = assetGroupTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    const result = await tools[0].handler({ action: 'list', customer_id: '1234567890', format: 'json' }) as { success: boolean };
    expect(result.success).toBe(true);
    expect(queryMock).toHaveBeenCalled();
  });

  it('handles pause action with dryRun=true by passing validate_only=true', async () => {
    const tools = assetGroupTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    await tools[0].handler({
      action: 'pause',
      customer_id: '1234567890',
      resource_names: ['customers/1234567890/assetGroups/111'],
      dryRun: true,
      format: 'json',
    });
    expect(updateMock).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          resource_name: 'customers/1234567890/assetGroups/111',
          status: 'PAUSED',
        }),
      ]),
      { validate_only: true, partial_failure: true },
    );
  });
});
