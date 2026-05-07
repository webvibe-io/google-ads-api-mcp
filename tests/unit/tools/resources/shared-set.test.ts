import { describe, it, expect, vi } from 'vitest';
import { sharedSetTools } from '../../../../src/tools/resources/shared-set.js';

const queryMock = vi.fn().mockResolvedValue([
  { shared_set: { id: '111', name: 'Shared 1', status: 'ENABLED' } },
]);
const updateMock = vi.fn().mockResolvedValue({ results: [{ resource_name: 'customers/1/sharedSets/111' }] });
const fakeFactory = {
  get: vi.fn().mockReturnValue({
    query: queryMock,
    sharedSets: {
      update: updateMock,
      create: vi.fn().mockResolvedValue({ results: [] }),
      remove: vi.fn().mockResolvedValue({ results: [] }),
    },
  }),
};

describe('sharedSetTools', () => {
  it('returns one tool named "shared_set" with requiresWrites=false', () => {
    const tools = sharedSetTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    expect(tools).toHaveLength(1);
    expect(tools[0].name).toBe('shared_set');
    expect(tools[0].requiresWrites).toBe(false);
  });

  it('handles list action via GAQL', async () => {
    const tools = sharedSetTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    const result = await tools[0].handler({ action: 'list', customer_id: '1234567890', format: 'json' }) as { success: boolean };
    expect(result.success).toBe(true);
    expect(queryMock).toHaveBeenCalled();
  });

  it('handles update action with dryRun=true by passing validate_only=true', async () => {
    const tools = sharedSetTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    await tools[0].handler({
      action: 'update',
      customer_id: '1234567890',
      operations: [{ resource_name: 'customers/1234567890/sharedSets/111', name: 'Updated' }],
      dryRun: true,
      format: 'json',
    });
    expect(updateMock).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          resource_name: 'customers/1234567890/sharedSets/111',
        }),
      ]),
      { validate_only: true, partial_failure: true },
    );
  });
});
