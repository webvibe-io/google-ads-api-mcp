import { z } from 'zod';
import type { ToolDefinition } from '../registry.js';
import type { CustomerFactory } from '../../auth.js';
import { mapGoogleAdsError } from '../../helpers/errors.js';
import { formatRows } from '../../helpers/format.js';

const InputSchema = z.object({
  customer_id: z.string().optional(),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  campaign_id: z.string().regex(/^\d+$/).optional(),
  format: z.enum(['json', 'table', 'csv']).default('json'),
});

interface Deps {
  factory: CustomerFactory;
}

export function getSearchTermsTool(deps: Deps): ToolDefinition {
  return {
    name: 'get_search_terms',
    description:
      'Search terms report: actual user queries that triggered ads, with match type, impressions, clicks, cost, conversions.',
    inputSchema: InputSchema,
    handler: async (input) => {
      const typed = input as z.infer<typeof InputSchema>;
      try {
        const customer = deps.factory.get(typed.customer_id);
        const filters = [`segments.date BETWEEN '${typed.start_date}' AND '${typed.end_date}'`];
        if (typed.campaign_id) filters.push(`campaign.id = ${typed.campaign_id}`);
        const rows = await customer.query(`
          SELECT
            search_term_view.search_term,
            search_term_view.status,
            campaign.id,
            ad_group.id,
            metrics.impressions,
            metrics.clicks,
            metrics.cost_micros,
            metrics.conversions
          FROM search_term_view
          WHERE ${filters.join(' AND ')}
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
