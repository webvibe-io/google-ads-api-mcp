import { describe, it, expect, vi } from 'vitest';
import { CustomerFactory } from '../../src/auth.js';

vi.mock('google-ads-api', () => {
  return {
    GoogleAdsApi: vi.fn().mockImplementation(() => ({
      Customer: vi.fn().mockImplementation((opts: { customer_id: string }) => ({
        customer_id: opts.customer_id,
      })),
    })),
  };
});

describe('CustomerFactory', () => {
  const cfg = {
    developerToken: 'dev',
    clientId: 'cid',
    clientSecret: 'sec',
    refreshToken: 'rt',
    loginCustomerId: undefined,
    defaultCustomerId: undefined,
    dangerZoneEnableWrites: false,
  };

  it('creates a Customer with the requested id', () => {
    const factory = new CustomerFactory(cfg);
    const c = factory.get('1234567890');
    expect((c as unknown as { customer_id: string }).customer_id).toBe('1234567890');
  });

  it('caches Customer instances per customer_id', () => {
    const factory = new CustomerFactory(cfg);
    const c1 = factory.get('1234567890');
    const c2 = factory.get('1234567890');
    expect(c1).toBe(c2);
  });

  it('normalizes formatted customer_id input', () => {
    const factory = new CustomerFactory(cfg);
    const c = factory.get('123-456-7890');
    expect((c as unknown as { customer_id: string }).customer_id).toBe('1234567890');
  });

  it('uses defaultCustomerId when no id passed and default is set', () => {
    const factory = new CustomerFactory({ ...cfg, defaultCustomerId: '9876543210' });
    const c = factory.get();
    expect((c as unknown as { customer_id: string }).customer_id).toBe('9876543210');
  });

  it('throws when no id and no default', () => {
    const factory = new CustomerFactory(cfg);
    expect(() => factory.get()).toThrow(/customer_id/);
  });
});
