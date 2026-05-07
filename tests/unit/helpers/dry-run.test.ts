import { describe, it, expect, vi } from 'vitest';
import { withDryRun } from '../../../src/helpers/dry-run.js';

describe('withDryRun', () => {
  it('passes validate_only=true and partial_failure=true when dryRun=true', async () => {
    const mutateFn = vi.fn().mockResolvedValue({ results: [] });
    await withDryRun(mutateFn, [{ resource_name: 'x' }], true);
    expect(mutateFn).toHaveBeenCalledWith(
      [{ resource_name: 'x' }],
      { validate_only: true, partial_failure: true },
    );
  });

  it('passes validate_only=false when dryRun=false', async () => {
    const mutateFn = vi.fn().mockResolvedValue({ results: [] });
    await withDryRun(mutateFn, [{ resource_name: 'x' }], false);
    expect(mutateFn).toHaveBeenCalledWith(
      [{ resource_name: 'x' }],
      { validate_only: false, partial_failure: true },
    );
  });

  it('returns the mutate response untouched', async () => {
    const response = { results: [{ resource_name: 'customers/1/campaigns/1' }] };
    const mutateFn = vi.fn().mockResolvedValue(response);
    const result = await withDryRun(mutateFn, [{}], true);
    expect(result).toEqual(response);
  });
});
