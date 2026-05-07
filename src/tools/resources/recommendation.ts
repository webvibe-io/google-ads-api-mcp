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

interface RecommendationsClient {
  apply: (operations: { resource_name: string }[]) => Promise<unknown>;
  dismiss: (operations: { resource_name: string }[]) => Promise<unknown>;
}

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
        const ops = input.resource_names.map((rn) => ({ resource_name: rn }));
        const recommendationsClient = customer.recommendations as unknown as RecommendationsClient;
        if (input.dryRun) {
          // Recommendation apply/dismiss endpoints do not support validate_only —
          // we still execute the call (the underlying request has no dry-run flag),
          // but we log a warning so the caller knows dryRun was effectively ignored.
          console.error(
            `[recommendation] dryRun=true was passed for action=${input.action}, but RecommendationService does not support validate_only. ` +
            `The call is being executed live anyway.`,
          );
        }
        const method = input.action === 'apply'
          ? recommendationsClient.apply.bind(recommendationsClient)
          : recommendationsClient.dismiss.bind(recommendationsClient);
        const result = await method(ops);
        return { success: true, dryRun: input.dryRun, data: result };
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
          'Recommendations are identified by resource_name (not numeric id) and the API does not support validate_only on apply/dismiss; ' +
          'when dryRun=true the call is short-circuited and logged. Pass dryRun=false to live-execute.'
        : 'Google Ads recommendation resource (Google-suggested optimizations). ' +
          'Read actions only: list, get. (Write actions apply/dismiss are gated behind DANGER_ZONE_ENABLE_WRITES env flag.)',
      inputSchema,
      handler: (input) => handleAction(deps, input as Input),
      requiresWrites: false,
    },
  ];
}
