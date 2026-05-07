import { z } from 'zod';
import type { ToolDefinition } from '../registry.js';
import type { CustomerFactory } from '../../auth.js';
import { mapGoogleAdsError } from '../../helpers/errors.js';
import { formatRows } from '../../helpers/format.js';
import { withDryRun } from '../../helpers/dry-run.js';

const READ_ACTIONS = ['list', 'get'] as const;
const WRITE_ACTIONS = ['create', 'update', 'pause', 'remove'] as const;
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
  'ad_group_criterion.criterion_id',
  'ad_group_criterion.type',
  'ad_group_criterion.status',
  'ad_group_criterion.keyword.text',
  'ad_group_criterion.keyword.match_type',
  'ad_group_criterion.cpc_bid_micros',
  'ad_group_criterion.quality_info.quality_score',
  'ad_group_criterion.ad_group',
];

async function handleAction(deps: Deps, input: Input): Promise<unknown> {
  const customer = deps.factory.get(input.customer_id);
  try {
    switch (input.action) {
      case 'list': {
        const rows = await customer.query(
          `SELECT ${SELECT_FIELDS.join(', ')} FROM ad_group_criterion`,
        );
        return { success: true, data: formatRows(rows as unknown as Record<string, unknown>[], input.format) };
      }
      case 'get': {
        if (!input.resource_name) {
          throw new Error('action=get requires resource_name');
        }
        const id = input.resource_name.split('/').pop() ?? '';
        if (!/^[\d~]+$/.test(id)) {
          throw new Error(`Invalid resource_name: cannot extract composite id from "${input.resource_name}"`);
        }
        const criterionId = id.split('~')[1] ?? '';
        if (!/^\d+$/.test(criterionId)) {
          throw new Error(`Invalid resource_name: cannot extract numeric criterion id from "${input.resource_name}"`);
        }
        const rows = await customer.query(
          `SELECT ${SELECT_FIELDS.join(', ')} FROM ad_group_criterion WHERE ad_group_criterion.criterion_id = ${criterionId}`,
        );
        return { success: true, data: formatRows(rows as unknown as Record<string, unknown>[], input.format) };
      }
      case 'create':
      case 'update': {
        if (!input.operations || input.operations.length === 0) {
          throw new Error(`action=${input.action} requires operations[]`);
        }
        const method = input.action === 'create'
          ? customer.adGroupCriteria.create.bind(customer.adGroupCriteria)
          : customer.adGroupCriteria.update.bind(customer.adGroupCriteria);
        const result = await withDryRun(method as never, input.operations, input.dryRun);
        return { success: true, dryRun: input.dryRun, data: result };
      }
      case 'pause': {
        if (!input.resource_names || input.resource_names.length === 0) {
          throw new Error('action=pause requires resource_names[]');
        }
        const ops = input.resource_names.map((rn) => ({ resource_name: rn, status: 'PAUSED' }));
        const result = await withDryRun(
          customer.adGroupCriteria.update.bind(customer.adGroupCriteria) as never,
          ops,
          input.dryRun,
        );
        return { success: true, dryRun: input.dryRun, data: result };
      }
      case 'remove': {
        if (!input.resource_names || input.resource_names.length === 0) {
          throw new Error('action=remove requires resource_names[]');
        }
        const result = await withDryRun(
          customer.adGroupCriteria.remove.bind(customer.adGroupCriteria) as never,
          input.resource_names,
          input.dryRun,
        );
        return { success: true, dryRun: input.dryRun, data: result };
      }
      default:
        throw new Error(`Unsupported action: ${String(input.action)}`);
    }
  } catch (err) {
    return mapGoogleAdsError(err);
  }
}

export function adGroupCriterionTools(deps: Deps): ToolDefinition[] {
  const inputSchema = buildInputSchema(deps.dangerZoneEnableWrites);
  return [
    {
      name: 'ad_group_criterion',
      description: deps.dangerZoneEnableWrites
        ? 'Google Ads ad_group_criterion resource (keywords/audiences targeted by an ad group). Read actions: list, get. Write actions: create, update, pause, remove. ' +
          'Note: enable is not supported because criterion type cannot be re-enabled trivially. ' +
          'Resource names use a composite "<ad_group_id>~<criterion_id>" suffix. ' +
          'Write actions default to dryRun=true (validate_only) — pass dryRun=false to live-execute.'
        : 'Google Ads ad_group_criterion resource (keywords/audiences targeted by an ad group). Read actions only: list, get. ' +
          '(Write actions are gated behind DANGER_ZONE_ENABLE_WRITES env flag.)',
      inputSchema,
      handler: (input) => handleAction(deps, input as Input),
      requiresWrites: false,
    },
  ];
}
