import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { ToolRegistry, type ToolDefinition } from '../../../src/tools/registry.js';

const readOnlyTool: ToolDefinition = {
  name: 'read_only_tool',
  description: 'Reads stuff',
  inputSchema: z.object({ x: z.string() }),
  handler: () => Promise.resolve({ ok: true }),
  requiresWrites: false,
};

const writeTool: ToolDefinition = {
  name: 'write_tool',
  description: 'Mutates stuff',
  inputSchema: z.object({ y: z.string() }),
  handler: () => Promise.resolve({ ok: true }),
  requiresWrites: true,
};

describe('ToolRegistry', () => {
  it('lists only read tools when writes disabled', () => {
    const r = new ToolRegistry({ dangerZoneEnableWrites: false });
    r.register(readOnlyTool);
    r.register(writeTool);
    const names = r.list().map((t) => t.name);
    expect(names).toContain('read_only_tool');
    expect(names).not.toContain('write_tool');
  });

  it('lists both when writes enabled', () => {
    const r = new ToolRegistry({ dangerZoneEnableWrites: true });
    r.register(readOnlyTool);
    r.register(writeTool);
    const names = r.list().map((t) => t.name);
    expect(names).toContain('read_only_tool');
    expect(names).toContain('write_tool');
  });

  it('dispatches to the registered handler', async () => {
    const r = new ToolRegistry({ dangerZoneEnableWrites: false });
    r.register({
      name: 'echo',
      description: 'Echoes',
      inputSchema: z.object({ msg: z.string() }),
      handler: ({ msg }) => Promise.resolve({ echoed: msg }),
      requiresWrites: false,
    });
    const result = await r.call('echo', { msg: 'hi' });
    expect(result).toEqual({ echoed: 'hi' });
  });

  it('refuses to call write tools when writes disabled', async () => {
    const r = new ToolRegistry({ dangerZoneEnableWrites: false });
    r.register(writeTool);
    await expect(r.call('write_tool', { y: 'z' })).rejects.toThrow(/Danger Zone/);
  });

  it('throws on unknown tool name', async () => {
    const r = new ToolRegistry({ dangerZoneEnableWrites: false });
    await expect(r.call('nope', {})).rejects.toThrow(/unknown/i);
  });

  it('validates input via zod schema', async () => {
    const r = new ToolRegistry({ dangerZoneEnableWrites: false });
    r.register(readOnlyTool);
    await expect(r.call('read_only_tool', { x: 123 })).rejects.toThrow();
  });
});
