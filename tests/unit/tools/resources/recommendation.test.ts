import { describe, it, expect, vi } from 'vitest';
import { recommendationTools } from '../../../../src/tools/resources/recommendation.js';

const queryMock = vi.fn().mockResolvedValue([
  { recommendation: { resource_name: 'customers/1234567890/recommendations/abc123', type: 'KEYWORD' } },
]);
const dismissMock = vi.fn().mockResolvedValue({ results: [] });
const applyMock = vi.fn().mockResolvedValue({ results: [] });
const fakeFactory = {
  get: vi.fn().mockReturnValue({
    query: queryMock,
    recommendations: {
      apply: applyMock,
      dismiss: dismissMock,
    },
  }),
};

describe('recommendationTools', () => {
  it('returns one tool named "recommendation" with requiresWrites=false', () => {
    const tools = recommendationTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    expect(tools).toHaveLength(1);
    expect(tools[0].name).toBe('recommendation');
    expect(tools[0].requiresWrites).toBe(false);
  });

  it('handles list action via GAQL', async () => {
    const tools = recommendationTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    const result = await tools[0].handler({ action: 'list', customer_id: '1234567890', format: 'json' }) as { success: boolean };
    expect(result.success).toBe(true);
    expect(queryMock).toHaveBeenCalled();
  });

  it('handles dismiss action with dryRun=true', async () => {
    const tools = recommendationTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    await tools[0].handler({
      action: 'dismiss',
      customer_id: '1234567890',
      resource_names: ['customers/1234567890/recommendations/abc123'],
      dryRun: true,
      format: 'json',
    });
    expect(dismissMock).toHaveBeenCalled();
  });
});
