import { z } from 'zod';
import type { ToolDefinition } from '../registry.js';
import type { CustomerFactory } from '../../auth.js';
import { mapGoogleAdsError } from '../../helpers/errors.js';
import { formatRows } from '../../helpers/format.js';

const InputSchema = z.object({
  customer_id: z.string().optional(),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  campaign_ids: z.array(z.string().regex(/^\d+$/)).optional(),
  format: z.enum(['json', 'table', 'csv']).default('json'),
});

interface Deps {
  factory: CustomerFactory;
}

export function getCampaignMetricsTool(deps: Deps): ToolDefinition {
  return {
    name: 'get_campaign_metrics',
    description:
      'Aggregated performance metrics per campaign for a date range: impressions, clicks, cost, conversions, conversion value, average CPC, CTR. ' +
      'Date format: YYYY-MM-DD. Optional campaign_ids filter (default: all campaigns).',
    inputSchema: InputSchema,
    handler: async (input) => {
      const typed = input as z.infer<typeof InputSchema>;
      try {
        const customer = deps.factory.get(typed.customer_id);
        const filter = typed.campaign_ids?.length
          ? `AND campaign.id IN (${typed.campaign_ids.join(',')})`
          : '';
        const rows = await customer.query(`
          SELECT
            campaign.id,
            campaign.name,
            campaign.status,
            metrics.impressions,
            metrics.clicks,
            metrics.cost_micros,
            metrics.conversions,
            metrics.conversions_value,
            metrics.average_cpc,
            metrics.ctr
          FROM campaign
          WHERE segments.date BETWEEN '${typed.start_date}' AND '${typed.end_date}'
          ${filter}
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
