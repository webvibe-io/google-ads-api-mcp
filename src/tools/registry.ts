import type { ZodSchema } from 'zod';

export interface ToolDefinition<TInput = unknown, TOutput = unknown> {
  name: string;
  description: string;
  inputSchema: ZodSchema<TInput>;
  handler: (input: TInput) => Promise<TOutput>;
  requiresWrites: boolean;
}

interface RegistryConfig {
  dangerZoneEnableWrites: boolean;
}

export class ToolRegistry {
  private readonly tools = new Map<string, ToolDefinition>();

  constructor(private readonly config: RegistryConfig) {}

  register<TInput, TOutput>(tool: ToolDefinition<TInput, TOutput>): void {
    this.tools.set(tool.name, tool as ToolDefinition);
  }

  list(): ToolDefinition[] {
    const all = Array.from(this.tools.values());
    if (this.config.dangerZoneEnableWrites) return all;
    return all.filter((t) => !t.requiresWrites);
  }

  async call(name: string, rawInput: unknown): Promise<unknown> {
    const tool = this.tools.get(name);
    if (!tool) {
      throw new Error(`Unknown tool: ${name}`);
    }
    if (tool.requiresWrites && !this.config.dangerZoneEnableWrites) {
      throw new Error(
        `Tool "${name}" requires Danger Zone (DANGER_ZONE_ENABLE_WRITES=true).`,
      );
    }
    const parsed = tool.inputSchema.parse(rawInput);
    return tool.handler(parsed);
  }
}
