import { z } from 'zod';
import type { ToolDefinition } from '../registry.js';
import type { SchemaCache } from '../../schema-cache.js';
import { formatRows } from '../../helpers/format.js';

const InputSchema = z.object({
  resource_name: z.string(),
  selectable_only: z.boolean().default(false),
  format: z.enum(['json', 'table', 'csv']).default('json'),
});

interface Deps {
  schemaCache: SchemaCache;
}

export function describeResourceTool(deps: Deps): ToolDefinition {
  return {
    name: 'describe_resource',
    description:
      'Look up the schema (field list) of a Google Ads resource from the cached snapshot. ' +
      'Useful before writing a custom GAQL query via run_gaql. Set selectable_only=true to filter to fields usable in SELECT.',
    inputSchema: InputSchema,
    handler: (input) => {
      const typed = input as z.infer<typeof InputSchema>;
      const fields = typed.selectable_only
        ? deps.schemaCache.selectableFields(typed.resource_name)
        : deps.schemaCache.describeResource(typed.resource_name);
      if (!fields || fields.length === 0) {
        return Promise.resolve({
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: `Resource "${typed.resource_name}" not in schema cache.`,
          },
        });
      }
      return Promise.resolve({
        success: true,
        data: formatRows(fields as unknown as Record<string, unknown>[], typed.format),
      });
    },
    requiresWrites: false,
  };
}
