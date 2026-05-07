import { z } from 'zod';
import type { ToolDefinition } from '../registry.js';
import type { CustomerFactory } from '../../auth.js';
import { mapGoogleAdsError } from '../../helpers/errors.js';
import { formatRows } from '../../helpers/format.js';

const InputSchema = z.object({
  action: z.enum(['list', 'get']),
  customer_id: z.string().optional(),
  format: z.enum(['json', 'table', 'csv']).default('json'),
});

type Input = z.infer<typeof InputSchema>;

interface Deps {
  factory: CustomerFactory;
  // Accepted for symmetry with other resource tools (the customer resource has no write actions,
  // so the flag is unused here).
  dangerZoneEnableWrites?: boolean;
}

const SELECT_FIELDS = [
  'customer.id',
  'customer.descriptive_name',
  'customer.currency_code',
  'customer.time_zone',
  'customer.test_account',
  'customer.manager',
  'customer.status',
];

async function handleAction(deps: Deps, input: Input): Promise<unknown> {
  const customer = deps.factory.get(input.customer_id);
  try {
    if (input.action === 'list' || input.action === 'get') {
      const rows = await customer.query(
        `SELECT ${SELECT_FIELDS.join(', ')} FROM customer`,
      );
      return {
        success: true,
        data: formatRows(rows as unknown as Record<string, unknown>[], input.format),
      };
    }
    throw new Error(`Unsupported action: ${String(input.action)}`);
  } catch (err) {
    return mapGoogleAdsError(err);
  }
}

export function customerTools(deps: Deps): ToolDefinition[] {
  return [
    {
      name: 'customer',
      description:
        'Read-only access to the customer (Google Ads account) resource. Actions: list, get. ' +
        'Returns account-level metadata (id, name, currency, timezone, manager status).',
      inputSchema: InputSchema,
      handler: (input) => handleAction(deps, input as Input),
      requiresWrites: false,
    },
  ];
}
