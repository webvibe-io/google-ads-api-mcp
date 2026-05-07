import { z } from 'zod';
import type { ToolDefinition } from '../registry.js';
import type { CustomerFactory } from '../../auth.js';
import { mapGoogleAdsError } from '../../helpers/errors.js';
import { withDryRun } from '../../helpers/dry-run.js';

const InputSchema = z.object({
  customer_id: z.string().optional(),
  mutate_operations: z.array(z.record(z.unknown())),
  dryRun: z.boolean().default(true),
});

interface Deps {
  factory: CustomerFactory;
}

export function runMutateTool(deps: Deps): ToolDefinition {
  return {
    name: 'run_mutate',
    description:
      'EXPERT TOOL. Run an arbitrary atomic Google Ads mutate request: a list of MutateOperation objects, ' +
      'each containing exactly one *_operation field (e.g. campaign_operation: { create: { ... } }). ' +
      'Available only when DANGER_ZONE_ENABLE_WRITES=true. Defaults to dryRun=true (validate_only).',
    inputSchema: InputSchema,
    handler: async (input) => {
      const typed = input as z.infer<typeof InputSchema>;
      try {
        const customer = deps.factory.get(typed.customer_id);
        const result = await withDryRun(
          (customer as unknown as { mutateResources: (ops: unknown[], opts: unknown) => Promise<unknown> }).mutateResources.bind(customer) as never,
          typed.mutate_operations,
          typed.dryRun,
        );
        return { success: true, dryRun: typed.dryRun, data: result };
      } catch (err) {
        return mapGoogleAdsError(err);
      }
    },
    requiresWrites: true,
  };
}
