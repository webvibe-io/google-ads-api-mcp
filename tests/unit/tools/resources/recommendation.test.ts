import { describe, it, expect, vi, beforeEach } from 'vitest';
import { recommendationTools } from '../../../../src/tools/resources/recommendation.js';

const queryMock = vi.fn().mockResolvedValue([
  { recommendation: { resource_name: 'customers/1234567890/recommendations/abc123', type: 'KEYWORD' } },
]);
const dismissRecommendationMock = vi.fn().mockResolvedValue({ results: [] });
const applyRecommendationMock = vi.fn().mockResolvedValue({ results: [] });
const fakeFactory = {
  get: vi.fn().mockReturnValue({
    query: queryMock,
    recommendations: {
      applyRecommendation: applyRecommendationMock,
      dismissRecommendation: dismissRecommendationMock,
    },
  }),
};

beforeEach(() => {
  queryMock.mockClear();
  applyRecommendationMock.mockClear();
  dismissRecommendationMock.mockClear();
});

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

  it('refuses dismiss when dryRun=true (RecommendationService has no validate_only)', async () => {
    const tools = recommendationTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    const result = await tools[0].handler({
      action: 'dismiss',
      customer_id: '1234567890',
      resource_names: ['customers/1234567890/recommendations/abc123'],
      dryRun: true,
      format: 'json',
    }) as { success: boolean; error?: { code: string; message: string } };
    expect(result.success).toBe(false);
    expect(result.error?.code).toBe('DRY_RUN_NOT_SUPPORTED');
    expect(dismissRecommendationMock).not.toHaveBeenCalled();
  });

  it('refuses apply when dryRun=true', async () => {
    const tools = recommendationTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    const result = await tools[0].handler({
      action: 'apply',
      customer_id: '1234567890',
      resource_names: ['customers/1234567890/recommendations/abc123'],
      dryRun: true,
      format: 'json',
    }) as { success: boolean; error?: { code: string; message: string } };
    expect(result.success).toBe(false);
    expect(result.error?.code).toBe('DRY_RUN_NOT_SUPPORTED');
    expect(applyRecommendationMock).not.toHaveBeenCalled();
  });

  it('calls applyRecommendation with a single request object when dryRun=false', async () => {
    const tools = recommendationTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    await tools[0].handler({
      action: 'apply',
      customer_id: '1234567890',
      resource_names: ['customers/1234567890/recommendations/abc123'],
      dryRun: false,
      format: 'json',
    });
    expect(applyRecommendationMock).toHaveBeenCalledTimes(1);
    expect(applyRecommendationMock).toHaveBeenCalledWith(
      expect.objectContaining({
        customer_id: '1234567890',
        operations: [{ resource_name: 'customers/1234567890/recommendations/abc123' }],
        partial_failure: true,
      }),
    );
  });

  it('calls dismissRecommendation with a single request object when dryRun=false', async () => {
    const tools = recommendationTools({ factory: fakeFactory as never, dangerZoneEnableWrites: true });
    await tools[0].handler({
      action: 'dismiss',
      customer_id: '1234567890',
      resource_names: ['customers/1234567890/recommendations/abc123'],
      dryRun: false,
      format: 'json',
    });
    expect(dismissRecommendationMock).toHaveBeenCalledTimes(1);
    expect(dismissRecommendationMock).toHaveBeenCalledWith(
      expect.objectContaining({
        customer_id: '1234567890',
        operations: [{ resource_name: 'customers/1234567890/recommendations/abc123' }],
        partial_failure: true,
      }),
    );
  });
});
