import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

export interface SchemaField {
  name: string;
  category: string;
  data_type: string;
  selectable: boolean;
  filterable: boolean;
  sortable: boolean;
  is_repeated: boolean;
  type_url?: string;
  enum_values?: string[];
  selectable_with?: string[];
  attribute_resources?: string[];
  metrics?: string[];
  segments?: string[];
}

export interface SchemaMeta {
  api_version: string;
  synced_at: string;
  synced_from_customer_id: string;
  field_count: number;
}

export interface SchemaSnapshot {
  $meta: SchemaMeta;
  resources: Record<string, SchemaField[]>;
}

export class SchemaCache {
  constructor(private readonly snapshot: SchemaSnapshot) {}

  static fromGenerated(): SchemaCache {
    const __dirname = dirname(fileURLToPath(import.meta.url));
    const path = resolve(__dirname, 'generated/schema.json');
    const raw = readFileSync(path, 'utf-8');
    return new SchemaCache(JSON.parse(raw) as SchemaSnapshot);
  }

  listResources(): string[] {
    return Object.keys(this.snapshot.resources);
  }

  describeResource(name: string): SchemaField[] | null {
    return this.snapshot.resources[name] ?? null;
  }

  selectableFields(name: string): SchemaField[] {
    const fields = this.describeResource(name);
    if (!fields) return [];
    return fields.filter((f) => f.selectable);
  }

  meta(): SchemaMeta {
    return this.snapshot.$meta;
  }
}
