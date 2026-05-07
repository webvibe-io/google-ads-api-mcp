import { GoogleAdsApi, type Customer } from 'google-ads-api';
import { normalizeCustomerId } from './customer-id.js';
import type { AppConfig } from './config.js';

export class CustomerFactory {
  private readonly client: GoogleAdsApi;
  private readonly cache = new Map<string, Customer>();

  constructor(private readonly config: AppConfig) {
    this.client = new GoogleAdsApi({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      developer_token: config.developerToken,
    });
  }

  get(customerId?: string): Customer {
    const requested = customerId ?? this.config.defaultCustomerId;
    if (!requested) {
      throw new Error(
        'customer_id required: pass it as a tool argument or set DEFAULT_CUSTOMER_ID in env.',
      );
    }
    const normalized = normalizeCustomerId(requested);
    const cached = this.cache.get(normalized);
    if (cached) return cached;

    const customer = this.client.Customer({
      customer_id: normalized,
      refresh_token: this.config.refreshToken,
      login_customer_id: this.config.loginCustomerId,
    });
    this.cache.set(normalized, customer);
    return customer;
  }
}
