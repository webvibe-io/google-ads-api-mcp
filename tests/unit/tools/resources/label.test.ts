import { describe, it, expect, vi } from 'vitest';
import { labelTools } from '../../../../src/tools/resources/label.js';

const queryMock = vi.fn().mockResolvedValue([
  { label: { id: '111', name: 'Important', status: 'ENABLED' } },
]);
const updateMock = vi.fn().mockResolvedValue({ results: [{ resource_name: 'customers/1/labels/111' }] });
const fakeFactory = {
  get: vi.fn().mockReturnValue({
    query: queryMock,
    labels: {
      update: updateMock,
      create: vi.fn().mockResolvedValue({ results: [] }),
      remove: vi.fn().mockResolvedValue({ results: [] }),
    },
  }),
};

describe('labelTools', () => {
  it('returns one tool named "label" with requiresWrites=false', () => {
    const tools = labelTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    expect(tools).toHaveLength(1);
    expect(tools[0].name).toBe('label');
    expect(tools[0].requiresWrites).toBe(false);
  });

  it('handles list action via GAQL', async () => {
    const tools = labelTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    const result = await tools[0].handler({ action: 'list', customer_id: '1234567890', format: 'json' }) as { success: boolean };
    expect(result.success).toBe(true);
    expect(queryMock).toHaveBeenCalled();
  });

  it('handles update action with dryRun=true by passing validate_only=true', async () => {
    const tools = labelTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    await tools[0].handler({
      action: 'update',
      customer_id: '1234567890',
      operations: [{ resource_name: 'customers/1234567890/labels/111', name: 'Updated' }],
      dryRun: true,
      format: 'json',
    });
    expect(updateMock).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          resource_name: 'customers/1234567890/labels/111',
        }),
      ]),
      { validate_only: true, partial_failure: true },
    );
  });
});
