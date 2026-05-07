import { describe, it, expect, vi } from 'vitest';
import { runMutateTool } from '../../../../src/tools/escape/run-mutate.js';

const mutateMock = vi.fn().mockResolvedValue({ results: [] });
const fakeFactory = {
  get: vi.fn().mockReturnValue({
    mutateResources: mutateMock,
  }),
};

describe('runMutateTool', () => {
  it('exposes a write tool requiring Danger Zone', () => {
    const tool = runMutateTool({ factory: fakeFactory as never });
    expect(tool.name).toBe('run_mutate');
    expect(tool.requiresWrites).toBe(true);
  });

  it('passes mutate_operations to mutateResources with validate_only=true when dryRun=true', async () => {
    const tool = runMutateTool({ factory: fakeFactory as never });
    await tool.handler({
      customer_id: '1234567890',
      mutate_operations: [{ campaign_operation: { create: { name: 'X' } } }],
      dryRun: true,
    });
    expect(mutateMock).toHaveBeenCalledWith(
      [{ campaign_operation: { create: { name: 'X' } } }],
      { validate_only: true, partial_failure: true },
    );
  });
});
