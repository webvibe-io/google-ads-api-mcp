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
  ad_group_id: z.string().regex(/^\d+$/).optional(),
  format: z.enum(['json', 'table', 'csv']).default('json'),
});

interface Deps {
  factory: CustomerFactory;
}

export function getKeywordPerformanceTool(deps: Deps): ToolDefinition {
  return {
    name: 'get_keyword_performance',
    description:
      'Per-keyword performance: impressions, clicks, cost, quality score components, conversions. ' +
      'Filter by campaign_id and/or ad_group_id. Returns only keyword-type criteria.',
    inputSchema: InputSchema,
    handler: async (input) => {
      const typed = input as z.infer<typeof InputSchema>;
      try {
        const customer = deps.factory.get(typed.customer_id);
        const filters = [
          `segments.date BETWEEN '${typed.start_date}' AND '${typed.end_date}'`,
          `ad_group_criterion.type = 'KEYWORD'`,
        ];
        if (typed.campaign_id) filters.push(`campaign.id = ${typed.campaign_id}`);
        if (typed.ad_group_id) filters.push(`ad_group.id = ${typed.ad_group_id}`);
        const rows = await customer.query(`
          SELECT
            campaign.id,
            ad_group.id,
            ad_group_criterion.criterion_id,
            ad_group_criterion.keyword.text,
            ad_group_criterion.keyword.match_type,
            ad_group_criterion.status,
            ad_group_criterion.quality_info.quality_score,
            ad_group_criterion.quality_info.creative_quality_score,
            ad_group_criterion.quality_info.post_click_quality_score,
            ad_group_criterion.quality_info.search_predicted_ctr,
            metrics.impressions,
            metrics.clicks,
            metrics.cost_micros,
            metrics.conversions
          FROM keyword_view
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
