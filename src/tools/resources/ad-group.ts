import { z } from 'zod';
import type { ToolDefinition } from '../registry.js';
import type { CustomerFactory } from '../../auth.js';
import { mapGoogleAdsError } from '../../helpers/errors.js';
import { formatRows } from '../../helpers/format.js';
import { withDryRun } from '../../helpers/dry-run.js';

const READ_ACTIONS = ['list', 'get'] as const;
const WRITE_ACTIONS = ['create', 'update', 'pause', 'enable', 'remove'] as const;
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
  'ad_group.id',
  'ad_group.name',
  'ad_group.status',
  'ad_group.type',
  'ad_group.cpc_bid_micros',
  'ad_group.campaign',
];

async function handleAction(deps: Deps, input: Input): Promise<unknown> {
  const customer = deps.factory.get(input.customer_id);
  try {
    switch (input.action) {
      case 'list': {
        const rows = await customer.query(
          `SELECT ${SELECT_FIELDS.join(', ')} FROM ad_group`,
        );
        return { success: true, data: formatRows(rows as unknown as Record<string, unknown>[], input.format) };
      }
      case 'get': {
        if (!input.resource_name) {
          throw new Error('action=get requires resource_name');
        }
        const id = input.resource_name.split('/').pop() ?? '';
        if (!/^\d+$/.test(id)) {
          throw new Error(`Invalid resource_name: cannot extract numeric id from "${input.resource_name}"`);
        }
        const rows = await customer.query(
          `SELECT ${SELECT_FIELDS.join(', ')} FROM ad_group WHERE ad_group.id = ${id}`,
        );
        return { success: true, data: formatRows(rows as unknown as Record<string, unknown>[], input.format) };
      }
      case 'create':
      case 'update': {
        if (!input.operations || input.operations.length === 0) {
          throw new Error(`action=${input.action} requires operations[]`);
        }
        const method = input.action === 'create'
          ? customer.adGroups.create.bind(customer.adGroups)
          : customer.adGroups.update.bind(customer.adGroups);
        const result = await withDryRun(method as never, input.operations, input.dryRun);
        return { success: true, dryRun: input.dryRun, data: result };
      }
      case 'pause':
      case 'enable': {
        if (!input.resource_names || input.resource_names.length === 0) {
          throw new Error(`action=${input.action} requires resource_names[]`);
        }
        const status = input.action === 'pause' ? 'PAUSED' : 'ENABLED';
        const ops = input.resource_names.map((rn) => ({ resource_name: rn, status }));
        const result = await withDryRun(
          customer.adGroups.update.bind(customer.adGroups) as never,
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
          customer.adGroups.remove.bind(customer.adGroups) as never,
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

export function adGroupTools(deps: Deps): ToolDefinition[] {
  const inputSchema = buildInputSchema(deps.dangerZoneEnableWrites);
  return [
    {
      name: 'ad_group',
      description: deps.dangerZoneEnableWrites
        ? 'Google Ads ad_group resource. Read actions: list, get. Write actions: create, update, pause, enable, remove. ' +
          'Write actions default to dryRun=true (validate_only) — pass dryRun=false to live-execute. ' +
          'Use resource_names for batch pause/enable/remove; operations[] for create/update payloads.'
        : 'Google Ads ad_group resource. Read actions only: list, get. ' +
          '(Write actions are gated behind DANGER_ZONE_ENABLE_WRITES env flag.)',
      inputSchema,
      handler: (input) => handleAction(deps, input as Input),
      requiresWrites: false,
    },
  ];
}
