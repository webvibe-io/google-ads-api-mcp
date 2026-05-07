import { z } from 'zod';
import type { ToolDefinition } from '../registry.js';
import type { CustomerFactory } from '../../auth.js';
import type { SchemaCache } from '../../schema-cache.js';
import { mapGoogleAdsError } from '../../helpers/errors.js';
import { formatRows } from '../../helpers/format.js';

const InputSchema = z.object({
  customer_id: z.string().optional(),
  query: z.string().min(1),
  format: z.enum(['json', 'table', 'csv']).default('json'),
});

interface Deps {
  factory: CustomerFactory;
  schemaCache: SchemaCache;
}

export function runGaqlTool(deps: Deps): ToolDefinition {
  const topResources = ['campaign', 'ad_group', 'ad_group_ad', 'ad_group_criterion', 'search_term_view'];
  const fieldHints = topResources
    .map((r) => {
      const fields = deps.schemaCache.selectableFields(r);
      const names = fields.slice(0, 12).map((f) => f.name).join(', ');
      return `${r}: ${names}${fields.length > 12 ? ', …' : ''}`;
    })
    .join('\n');

  return {
    name: 'run_gaql',
    description:
      'Run an arbitrary GAQL query against the Google Ads API. ' +
      'Use describe_resource to see all available fields. Top resources and example fields:\n' +
      fieldHints,
    inputSchema: InputSchema,
    handler: async (input) => {
      const typed = input as z.infer<typeof InputSchema>;
      try {
        const customer = deps.factory.get(typed.customer_id);
        const rows = await customer.query(typed.query);
        return {
          success: true,
          data: formatRows(rows as unknown as Record<string, unknown>[], typed.format),
        };
      } catch (err) {
        return mapGoogleAdsError(err);
      }
    },
    requiresWrites: false,
  };
}
