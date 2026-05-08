import { z } from 'zod';
import type { ToolDefinition } from '../registry.js';
import type { CustomerFactory } from '../../auth.js';
import { mapGoogleAdsError } from '../../helpers/errors.js';
import { formatRows } from '../../helpers/format.js';

const READ_ACTIONS = ['list', 'get'] as const;
const WRITE_ACTIONS = ['apply', 'dismiss'] as const;
const ALL_ACTIONS = [...READ_ACTIONS, ...WRITE_ACTIONS] as const;

const FullInputSchema = z.object({
  action: z.enum(ALL_ACTIONS),
  customer_id: z.string().optional(),
  format: z.enum(['json', 'table', 'csv']).default('json'),
  resource_name: z.string().optional(),
  resource_names: z.array(z.string()).optional(),
  operations: z.array(z.record(z.unknown())).optional(),
  dryRun: z.boolean().default(true),
});

type Input = z.infer<typeof FullInputSchema>;

function buildInputSchema(allowWrites: boolean) {
  if (allowWrites) return FullInputSchema;
  return FullInputSchema.extend({
    action: z.enum(READ_ACTIONS),
  });
}

interface Deps {
  factory: CustomerFactory;
  dangerZoneEnableWrites: boolean;
}

const SELECT_FIELDS = [
  'recommendation.resource_name',
  'recommendation.type',
  'recommendation.impact.base_metrics.cost_micros',
  'recommendation.impact.base_metrics.clicks',
  'recommendation.impact.potential_metrics.cost_micros',
  'recommendation.dismissed',
  'recommendation.campaign',
];

const RESOURCE_NAME_RE = /^customers\/\d+\/recommendations\/[\w~]+$/;
const CUSTOMER_ID_RE = /^customers\/(\d+)\/recommendations\//;

async function handleAction(deps: Deps, input: Input): Promise<unknown> {
  const customer = deps.factory.get(input.customer_id);
  try {
    switch (input.action) {
      case 'list': {
        const rows = await customer.query(
          `SELECT ${SELECT_FIELDS.join(', ')} FROM recommendation`,
        );
        return { success: true, data: formatRows(rows as unknown as Record<string, unknown>[], input.format) };
      }
      case 'get': {
        if (!input.resource_name) {
          throw new Error('action=get requires resource_name');
        }
        if (!RESOURCE_NAME_RE.test(input.resource_name)) {
          throw new Error(`Invalid resource_name: "${input.resource_name}" does not match recommendations resource_name pattern`);
        }
        const rows = await customer.query(
          `SELECT ${SELECT_FIELDS.join(', ')} FROM recommendation WHERE recommendation.resource_name = '${input.resource_name}'`,
        );
        return { success: true, data: formatRows(rows as unknown as Record<string, unknown>[], input.format) };
      }
      case 'apply':
      case 'dismiss': {
        if (!input.resource_names || input.resource_names.length === 0) {
          throw new Error(`action=${input.action} requires resource_names[]`);
        }
        for (const rn of input.resource_names) {
          if (!RESOURCE_NAME_RE.test(rn)) {
            throw new Error(`Invalid resource_name: "${rn}" does not match recommendations resource_name pattern`);
          }
        }
        if (input.dryRun) {
          // RecommendationService.applyRecommendation / dismissRecommendation do not
          // accept a validate_only flag (verified against google-ads-node v23 protos:
          // IApplyRecommendationRequest / IDismissRecommendationRequest expose only
          // customer_id, operations, partial_failure). To avoid silent live execution
          // we refuse the call and ask the caller to opt in explicitly.
          return {
            success: false,
            error: {
              code: 'DRY_RUN_NOT_SUPPORTED',
              message:
                `recommendations.${input.action} does not support validate_only on Google Ads API v23. ` +
                'To execute live, set dryRun=false explicitly.',
            },
          };
        }
        const customerId =
          input.customer_id ?? CUSTOMER_ID_RE.exec(input.resource_names[0])?.[1];
        if (!customerId) {
          throw new Error(
            `Could not determine customer_id for recommendations.${input.action}; ` +
              'pass customer_id explicitly.',
          );
        }
        const operations = input.resource_names.map((rn) => ({ resource_name: rn }));
        const request = {
          customer_id: customerId,
          operations,
          partial_failure: true,
        };
        const result = input.action === 'apply'
          ? await customer.recommendations.applyRecommendation(request as never)
          : await customer.recommendations.dismissRecommendation(request as never);
        return { success: true, dryRun: false, data: result };
      }
      default:
        throw new Error(`Unsupported action: ${String(input.action)}`);
    }
  } catch (err) {
    return mapGoogleAdsError(err);
  }
}

export function recommendationTools(deps: Deps): ToolDefinition[] {
  const inputSchema = buildInputSchema(deps.dangerZoneEnableWrites);
  return [
    {
      name: 'recommendation',
      description: deps.dangerZoneEnableWrites
        ? 'Google Ads recommendation resource (Google-suggested optimizations). ' +
          'Read actions: list, get. Special write actions: apply, dismiss (NOT standard CRUD — apply executes the recommendation, dismiss removes it from the suggestions list). ' +
          'Recommendations are identified by resource_name (not numeric id). ' +
          'IMPORTANT: RecommendationService.applyRecommendation / dismissRecommendation do NOT support validate_only on Google Ads API v23. ' +
          'For safety, this tool refuses to execute when dryRun=true (default) and returns an error with code DRY_RUN_NOT_SUPPORTED — ' +
          'pass dryRun=false explicitly to opt in to live execution.'
        : 'Google Ads recommendation resource (Google-suggested optimizations). ' +
          'Read actions only: list, get. (Write actions apply/dismiss are gated behind DANGER_ZONE_ENABLE_WRITES env flag.)',
      inputSchema,
      handler: (input) => handleAction(deps, input as Input),
      requiresWrites: false,
    },
  ];
}
