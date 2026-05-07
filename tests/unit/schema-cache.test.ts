import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { SchemaCache, type SchemaSnapshot } from '../../src/schema-cache.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixturePath = resolve(__dirname, 'fixtures/schema-fixture.json');
const fixture = JSON.parse(readFileSync(fixturePath, 'utf-8')) as SchemaSnapshot;

describe('SchemaCache', () => {
  const cache = new SchemaCache(fixture);

  it('lists known resources', () => {
    const list = cache.listResources();
    expect(list).toContain('campaign');
    expect(list).toContain('metrics');
  });

  it('describes a resource by name', () => {
    const fields = cache.describeResource('campaign');
    expect(fields).not.toBeNull();
    expect(fields).toHaveLength(2);
    expect(fields![0].name).toBe('campaign.id');
  });

  it('returns null when resource unknown', () => {
    expect(cache.describeResource('nonexistent')).toBeNull();
  });

  it('exposes meta info', () => {
    expect(cache.meta().api_version).toBe('v24');
    expect(cache.meta().field_count).toBe(4);
  });

  it('lists selectable fields only', () => {
    const fields = cache.selectableFields('campaign');
    expect(fields.every((f) => f.selectable)).toBe(true);
  });
});
