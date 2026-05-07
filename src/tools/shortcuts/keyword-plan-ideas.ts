import { z } from 'zod';
import type { ToolDefinition } from '../registry.js';
import type { CustomerFactory } from '../../auth.js';
import { mapGoogleAdsError } from '../../helpers/errors.js';
import { formatRows } from '../../helpers/format.js';

const InputSchema = z
  .object({
    customer_id: z.string().optional(),
    keywords: z.array(z.string()).optional(),
    url: z.string().url().optional(),
    language_id: z.string().regex(/^\d+$/).default('1000'),
    geo_target_ids: z.array(z.string().regex(/^\d+$/)).default(['2840']),
    format: z.enum(['json', 'table', 'csv']).default('json'),
  })
  .refine((d) => (d.keywords && d.keywords.length > 0) || d.url, {
    message: 'Either keywords[] or url must be provided.',
  });

interface Deps {
  factory: CustomerFactory;
}

export function keywordPlanIdeasTool(deps: Deps): ToolDefinition {
  return {
    name: 'keyword_plan_ideas',
    description:
      'Keyword Planner: generate keyword ideas with monthly search volume, competition, and CPC bid range. ' +
      'Provide keywords[] (seed keywords), url (page to mine), or both. ' +
      'language_id and geo_target_ids reference Google constants (default: English/USA).',
    inputSchema: InputSchema,
    handler: async (input) => {
      const typed = input as z.infer<typeof InputSchema>;
      try {
        const customer = deps.factory.get(typed.customer_id);
        const request: Record<string, unknown> = {
          language: `languageConstants/${typed.language_id}`,
          geo_target_constants: typed.geo_target_ids.map((id) => `geoTargetConstants/${id}`),
        };
        if (typed.keywords?.length && typed.url) {
          request.keyword_and_url_seed = { keywords: typed.keywords, url: typed.url };
        } else if (typed.keywords?.length) {
          request.keyword_seed = { keywords: typed.keywords };
        } else if (typed.url) {
          request.url_seed = { url: typed.url };
        }
        const ideas: Record<string, unknown>[] = [];
        const stream = await (customer as unknown as {
          keywordPlanIdeas: {
            generateKeywordIdeas: (req: unknown) => Promise<Iterable<Record<string, unknown>>>;
          };
        }).keywordPlanIdeas.generateKeywordIdeas(request);
        for (const idea of stream) {
          ideas.push(idea);
        }
        return {
          success: true,
          data: formatRows(ideas, typed.format),
        };
      } catch (err) {
        return mapGoogleAdsError(err);
      }
    },
    requiresWrites: false,
  };
}
