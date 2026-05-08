import { z } from 'zod';
import type { ToolDefinition } from '../registry.js';
import type { CustomerFactory } from '../../auth.js';
import { mapGoogleAdsError } from '../../helpers/errors.js';
import { formatRows } from '../../helpers/format.js';
import { withDryRun } from '../../helpers/dry-run.js';

const READ_ACTIONS = ['list', 'get'] as const;
const WRITE_ACTIONS = ['create', 'update'] as const;
const ALL_ACTIONS = [...READ_ACTIONS, ...WRITE_ACTIONS] as const;

const FullInputSchema = z.object({
  action: z.enum(ALL_ACTIONS),
  customer_id: z.string().optional(),
  format: z.enum(['json', 'table', 'csv']).default('json'),
  resource_name: z.string().optional(),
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
  'asset.id',
  'asset.name',
  'asset.type',
  'asset.text_asset.text',
  'asset.image_asset.full_size.url',
  'asset.image_asset.full_size.height_pixels',
  'asset.image_asset.full_size.width_pixels',
  'asset.youtube_video_asset.youtube_video_id',
];

async function handleAction(deps: Deps, input: Input): Promise<unknown> {
  const customer = deps.factory.get(input.customer_id);
  try {
    switch (input.action) {
      case 'list': {
        const rows = await customer.query(
          `SELECT ${SELECT_FIELDS.join(', ')} FROM asset`,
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
          `SELECT ${SELECT_FIELDS.join(', ')} FROM asset WHERE asset.id = ${id}`,
        );
        return { success: true, data: formatRows(rows as unknown as Record<string, unknown>[], input.format) };
      }
      case 'create':
      case 'update': {
        if (!input.operations || input.operations.length === 0) {
          throw new Error(`action=${input.action} requires operations[]`);
        }
        const method = input.action === 'create'
          ? customer.assets.create.bind(customer.assets)
          : customer.assets.update.bind(customer.assets);
        const result = await withDryRun(method as never, input.operations, input.dryRun);
        return { success: true, dryRun: input.dryRun, data: result };
      }
      default:
        throw new Error(`Unsupported action: ${String(input.action)}`);
    }
  } catch (err) {
    return mapGoogleAdsError(err);
  }
}

export function assetTools(deps: Deps): ToolDefinition[] {
  const inputSchema = buildInputSchema(deps.dangerZoneEnableWrites);
  return [
    {
      name: 'asset',
      description: deps.dangerZoneEnableWrites
        ? 'Google Ads asset resource (text, image, YouTube video assets used by ads/campaigns). ' +
          'Read actions: list, get. Write actions: create, update. ' +
          'Note: Assets cannot be directly deleted via the Asset service in Google Ads API v23 — ' +
          'they must be unlinked from their parent resource (e.g. asset_group_asset, ad_group_ad_asset, customer_asset). ' +
          'Write actions default to dryRun=true (validate_only) — pass dryRun=false to live-execute.'
        : 'Google Ads asset resource (text, image, YouTube video assets used by ads/campaigns). ' +
          'Read actions only: list, get. (Write actions are gated behind DANGER_ZONE_ENABLE_WRITES env flag.) ' +
          'Note: Assets cannot be directly deleted; unlink via parent resource instead.',
      inputSchema,
      handler: (input) => handleAction(deps, input as Input),
      requiresWrites: false,
    },
  ];
}
