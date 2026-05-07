import { z } from 'zod';
import type { ToolDefinition } from '../registry.js';
import type { CustomerFactory } from '../../auth.js';
import { mapGoogleAdsError } from '../../helpers/errors.js';
import { formatRows } from '../../helpers/format.js';

const InputSchema = z.object({
  customer_id: z.string().optional(),
  start_datetime: z.string().regex(/^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}:\d{2})?$/),
  end_datetime: z.string().regex(/^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}:\d{2})?$/),
  resource_type: z
    .enum([
      'CAMPAIGN',
      'AD_GROUP',
      'AD',
      'AD_GROUP_CRITERION',
      'CAMPAIGN_CRITERION',
      'CAMPAIGN_BUDGET',
      'AD_GROUP_AD',
      'AD_GROUP_BID_MODIFIER',
      'AD_GROUP_FEED',
      'CAMPAIGN_FEED',
      'AD_GROUP_AD_ASSET_VIEW',
      'CAMPAIGN_ASSET',
    ])
    .optional(),
  format: z.enum(['json', 'table', 'csv']).default('json'),
});

interface Deps {
  factory: CustomerFactory;
}

export function getChangeHistoryTool(deps: Deps): ToolDefinition {
  return {
    name: 'get_change_history',
    description:
      'Change history (change_event resource): who changed what and when. ' +
      'Datetime format: YYYY-MM-DD HH:MM:SS or YYYY-MM-DD. Optional resource_type filter.',
    inputSchema: InputSchema,
    handler: async (input) => {
      const typed = input as z.infer<typeof InputSchema>;
      try {
        const customer = deps.factory.get(typed.customer_id);
        const filters = [
          `change_event.change_date_time BETWEEN '${typed.start_datetime}' AND '${typed.end_datetime}'`,
        ];
        if (typed.resource_type) {
          filters.push(`change_event.change_resource_type = '${typed.resource_type}'`);
        }
        const rows = await customer.query(`
          SELECT
            change_event.resource_name,
            change_event.change_date_time,
            change_event.change_resource_type,
            change_event.change_resource_name,
            change_event.changed_fields,
            change_event.client_type,
            change_event.user_email,
            change_event.old_resource,
            change_event.new_resource
          FROM change_event
          WHERE ${filters.join(' AND ')}
          ORDER BY change_event.change_date_time DESC
          LIMIT 1000
        `);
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
