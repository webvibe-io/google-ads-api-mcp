import { z } from 'zod';
import type { ToolDefinition } from '../registry.js';
import type { CustomerFactory } from '../../auth.js';
import { mapGoogleAdsError } from '../../helpers/errors.js';
import { formatRows } from '../../helpers/format.js';
import { formatCustomerId } from '../../customer-id.js';

const InputSchema = z.object({
  format: z.enum(['json', 'table', 'csv']).default('json'),
});

interface Deps {
  factory: CustomerFactory;
}

export function listAccountsTool(deps: Deps): ToolDefinition {
  return {
    name: 'list_accounts',
    description:
      'List Google Ads customer accounts accessible with the configured credentials. Returns formatted customer ids.',
    inputSchema: InputSchema,
    handler: async (input) => {
      const typed = input as z.infer<typeof InputSchema>;
      try {
        const customer = deps.factory.get();
        const result = await (customer as unknown as {
          listAccessibleCustomers: () => Promise<{ resource_names?: string[] }>;
        }).listAccessibleCustomers();
        const rows = (result.resource_names ?? []).map((rn: string) => {
          const id = rn.split('/').pop() ?? '';
          return { resource_name: rn, customer_id: id, formatted: formatCustomerId(id) };
        });
        return {
          success: true,
          data: formatRows(rows, typed.format),
        };
      } catch (err) {
        return mapGoogleAdsError(err);
      }
    },
    requiresWrites: false,
  };
}
