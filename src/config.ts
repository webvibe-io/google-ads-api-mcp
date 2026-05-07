import { z } from 'zod';

const ConfigSchema = z.object({
  GOOGLE_ADS_DEVELOPER_TOKEN: z.string().min(1),
  GOOGLE_ADS_CLIENT_ID: z.string().min(1),
  GOOGLE_ADS_CLIENT_SECRET: z.string().min(1),
  GOOGLE_ADS_REFRESH_TOKEN: z.string().min(1),
  GOOGLE_ADS_LOGIN_CUSTOMER_ID: z.string().optional(),
  DEFAULT_CUSTOMER_ID: z.string().optional(),
  DANGER_ZONE_ENABLE_WRITES: z.string().optional(),
});

export interface AppConfig {
  developerToken: string;
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  loginCustomerId?: string;
  defaultCustomerId?: string;
  dangerZoneEnableWrites: boolean;
}

export function loadConfig(env: Record<string, string | undefined>): AppConfig {
  const parsed = ConfigSchema.safeParse(env);
  if (!parsed.success) {
    const fields = parsed.error.issues
      .map((issue) => issue.path.join('.'))
      .join(', ');
    throw new Error(`Invalid config: missing or invalid env vars: ${fields}`);
  }
  const cfg = parsed.data;
  return {
    developerToken: cfg.GOOGLE_ADS_DEVELOPER_TOKEN,
    clientId: cfg.GOOGLE_ADS_CLIENT_ID,
    clientSecret: cfg.GOOGLE_ADS_CLIENT_SECRET,
    refreshToken: cfg.GOOGLE_ADS_REFRESH_TOKEN,
    loginCustomerId: cfg.GOOGLE_ADS_LOGIN_CUSTOMER_ID || undefined,
    defaultCustomerId: cfg.DEFAULT_CUSTOMER_ID || undefined,
    dangerZoneEnableWrites: cfg.DANGER_ZONE_ENABLE_WRITES === 'true',
  };
}
