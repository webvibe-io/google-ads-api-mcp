import { z } from 'zod';
import type { ToolDefinition } from '../registry.js';
import type { CustomerFactory } from '../../auth.js';
import { mapGoogleAdsError } from '../../helpers/errors.js';
import { formatRows } from '../../helpers/format.js';
import { withDryRun } from '../../helpers/dry-run.js';

const READ_ACTIONS = ['list', 'get'] as const;
const WRITE_ACTIONS = ['create', 'remove'] as const;

const InputSchema = z.object({
  action: z.enum([...READ_ACTIONS, ...WRITE_ACTIONS]),
  customer_id: z.string().optional(),
  format: z.enum(['json', 'table', 'csv']).default('json'),
  resource_name: z.string().optional(),
  resource_names: z.array(z.string()).optional(),
  operations: z.array(z.record(z.unknown())).optional(),
  dryRun: z.boolean().default(true),
});

type Input = z.infer<typeof InputSchema>;

interface Deps {
  factory: CustomerFactory;
}

const SELECT_FIELDS = [
  'customer_negative_criterion.id',
  'customer_negative_criterion.type',
  'customer_negative_criterion.placement.url',
  'customer_negative_criterion.youtube_channel.channel_id',
  'customer_negative_criterion.youtube_video.video_id',
];

async function handleAction(deps: Deps, input: Input): Promise<unknown> {
  const customer = deps.factory.get(input.customer_id);
  try {
    switch (input.action) {
      case 'list': {
        const rows = await customer.query(
          `SELECT ${SELECT_FIELDS.join(', ')} FROM customer_negative_criterion`,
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
          `SELECT ${SELECT_FIELDS.join(', ')} FROM customer_negative_criterion WHERE customer_negative_criterion.id = ${id}`,
        );
        return { success: true, data: formatRows(rows as unknown as Record<string, unknown>[], input.format) };
      }
      case 'create': {
        if (!input.operations || input.operations.length === 0) {
          throw new Error('action=create requires operations[]');
        }
        const result = await withDryRun(
          customer.customerNegativeCriteria.create.bind(customer.customerNegativeCriteria) as never,
          input.operations,
          input.dryRun,
        );
        return { success: true, dryRun: input.dryRun, data: result };
      }
      case 'remove': {
        if (!input.resource_names || input.resource_names.length === 0) {
          throw new Error('action=remove requires resource_names[]');
        }
        const result = await withDryRun(
          customer.customerNegativeCriteria.remove.bind(customer.customerNegativeCriteria) as never,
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

export function customerNegativeCriterionTools(deps: Deps): ToolDefinition[] {
  return [
    {
      name: 'customer_negative_criterion',
      description:
        'Google Ads customer_negative_criterion resource (account-level negative targeting like blocked placements/channels/videos). ' +
        'Read actions: list, get. Write actions: create, remove. ' +
        'Note: update is not supported because customer-level negatives are immutable; remove and re-create instead. ' +
        'Write actions default to dryRun=true (validate_only) — pass dryRun=false to live-execute.',
      inputSchema: InputSchema,
      handler: (input) => handleAction(deps, input as Input),
      requiresWrites: true,
    },
  ];
}
