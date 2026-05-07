import { describe, it, expect } from 'vitest';
import { loadConfig } from '../../src/config.js';

const VALID_ENV = {
  GOOGLE_ADS_DEVELOPER_TOKEN: 'dev_token',
  GOOGLE_ADS_CLIENT_ID: 'client.apps.googleusercontent.com',
  GOOGLE_ADS_CLIENT_SECRET: 'secret',
  GOOGLE_ADS_REFRESH_TOKEN: 'refresh',
};

describe('loadConfig', () => {
  it('parses required env vars', () => {
    const cfg = loadConfig(VALID_ENV);
    expect(cfg.developerToken).toBe('dev_token');
    expect(cfg.clientId).toBe('client.apps.googleusercontent.com');
    expect(cfg.dangerZoneEnableWrites).toBe(false);
  });

  it('returns dangerZoneEnableWrites=true when env says "true"', () => {
    const cfg = loadConfig({ ...VALID_ENV, DANGER_ZONE_ENABLE_WRITES: 'true' });
    expect(cfg.dangerZoneEnableWrites).toBe(true);
  });

  it('does not set dangerZoneEnableWrites for any non-"true" value', () => {
    expect(loadConfig({ ...VALID_ENV, DANGER_ZONE_ENABLE_WRITES: '1' }).dangerZoneEnableWrites).toBe(false);
    expect(loadConfig({ ...VALID_ENV, DANGER_ZONE_ENABLE_WRITES: 'yes' }).dangerZoneEnableWrites).toBe(false);
    expect(loadConfig({ ...VALID_ENV, DANGER_ZONE_ENABLE_WRITES: 'TRUE' }).dangerZoneEnableWrites).toBe(false);
  });

  it('parses optional loginCustomerId', () => {
    const cfg = loadConfig({ ...VALID_ENV, GOOGLE_ADS_LOGIN_CUSTOMER_ID: '1234567890' });
    expect(cfg.loginCustomerId).toBe('1234567890');
  });

  it('parses optional defaultCustomerId', () => {
    const cfg = loadConfig({ ...VALID_ENV, DEFAULT_CUSTOMER_ID: '1234567890' });
    expect(cfg.defaultCustomerId).toBe('1234567890');
  });

  it('throws when required env var missing', () => {
    expect(() => loadConfig({ ...VALID_ENV, GOOGLE_ADS_DEVELOPER_TOKEN: undefined })).toThrow(/GOOGLE_ADS_DEVELOPER_TOKEN/);
  });
});
