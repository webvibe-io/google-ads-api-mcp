import { describe, it, expect, vi } from 'vitest';
import { customerTools } from '../../../../src/tools/resources/customer.js';

const fakeFactory = {
  get: vi.fn().mockReturnValue({
    query: vi.fn().mockResolvedValue([
      { customer: { id: '1234567890', descriptive_name: 'Test Co', currency_code: 'USD' } },
    ]),
  }),
};

describe('customerTools', () => {
  it('exports a single read-only tool named "customer"', () => {
    const tools = customerTools({ factory: fakeFactory as never });
    expect(tools).toHaveLength(1);
    expect(tools[0].name).toBe('customer');
    expect(tools[0].requiresWrites).toBe(false);
  });

  it('handles list action', async () => {
    const tools = customerTools({ factory: fakeFactory as never });
    const result = await tools[0].handler({ action: 'list', customer_id: '1234567890', format: 'json' });
    expect(result).toBeDefined();
  });
});
