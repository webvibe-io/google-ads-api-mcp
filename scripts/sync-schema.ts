import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { config as loadEnv } from 'dotenv';
import { loadConfig } from '../src/config.js';
import { CustomerFactory } from '../src/auth.js';

// .env.local takes precedence over .env (standard local-override convention)
if (existsSync('.env.local')) {
  loadEnv({ path: '.env.local' });
}
loadEnv();

const config = loadConfig(process.env);
const factory = new CustomerFactory(config);
const sourceCustomerId = process.argv[2] ?? config.defaultCustomerId;
if (!sourceCustomerId) {
  console.error('Usage: npm run sync-schema -- <customer_id>');
  console.error('Or set DEFAULT_CUSTOMER_ID in env.');
  process.exit(1);
}

const customer = factory.get(sourceCustomerId);

const QUERY = `
  SELECT
    google_ads_field.name,
    google_ads_field.category,
    google_ads_field.data_type,
    google_ads_field.selectable,
    google_ads_field.filterable,
    google_ads_field.sortable,
    google_ads_field.is_repeated,
    google_ads_field.type_url,
    google_ads_field.enum_values,
    google_ads_field.selectable_with,
    google_ads_field.attribute_resources,
    google_ads_field.metrics,
    google_ads_field.segments
  FROM google_ads_field
`;

interface FieldRow {
  google_ads_field: {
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
  };
}

interface FieldEntry {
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

console.error(`Syncing schema from customer ${sourceCustomerId}...`);
const rows = await customer.query<FieldRow[]>(QUERY);

const resources: Record<string, FieldEntry[]> = {};
for (const row of rows) {
  const field = row.google_ads_field;
  const [resource] = field.name.split('.');
  if (!resources[resource]) resources[resource] = [];
  resources[resource].push({
    name: field.name,
    category: field.category,
    data_type: field.data_type,
    selectable: field.selectable,
    filterable: field.filterable,
    sortable: field.sortable,
    is_repeated: field.is_repeated,
    type_url: field.type_url,
    enum_values: field.enum_values,
    selectable_with: field.selectable_with,
    attribute_resources: field.attribute_resources,
    metrics: field.metrics,
    segments: field.segments,
  });
}

const output = {
  $meta: {
    api_version: 'v24',
    synced_at: new Date().toISOString(),
    synced_from_customer_id: sourceCustomerId,
    field_count: rows.length,
  },
  resources,
};

const outPath = resolve('src/generated/schema.json');
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(output, null, 2));
console.error(
  `Wrote ${rows.length} fields across ${Object.keys(resources).length} resources to ${outPath}.`,
);
