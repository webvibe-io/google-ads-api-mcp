#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { config as loadEnv } from 'dotenv';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { loadConfig } from './config.js';
import { CustomerFactory } from './auth.js';
import { SchemaCache } from './schema-cache.js';
import { ToolRegistry } from './tools/registry.js';
import { customerTools } from './tools/resources/customer.js';
import { campaignTools } from './tools/resources/campaign.js';
import { campaignBudgetTools } from './tools/resources/campaign-budget.js';
import { adGroupTools } from './tools/resources/ad-group.js';
import { adGroupAdTools } from './tools/resources/ad-group-ad.js';
import { adGroupCriterionTools } from './tools/resources/ad-group-criterion.js';
import { campaignCriterionTools } from './tools/resources/campaign-criterion.js';
import { assetTools } from './tools/resources/asset.js';
import { assetGroupTools } from './tools/resources/asset-group.js';
import { conversionActionTools } from './tools/resources/conversion-action.js';
import { audienceTools } from './tools/resources/audience.js';
import { labelTools } from './tools/resources/label.js';
import { customerNegativeCriterionTools } from './tools/resources/customer-negative-criterion.js';
import { sharedSetTools } from './tools/resources/shared-set.js';
import { recommendationTools } from './tools/resources/recommendation.js';
import { listAccountsTool } from './tools/shortcuts/list-accounts.js';
import { getCampaignMetricsTool } from './tools/shortcuts/get-campaign-metrics.js';
import { getKeywordPerformanceTool } from './tools/shortcuts/get-keyword-performance.js';
import { getSearchTermsTool } from './tools/shortcuts/get-search-terms.js';
import { getChangeHistoryTool } from './tools/shortcuts/get-change-history.js';
import { keywordPlanIdeasTool } from './tools/shortcuts/keyword-plan-ideas.js';
import { describeResourceTool } from './tools/shortcuts/describe-resource.js';
import { runGaqlTool } from './tools/escape/run-gaql.js';
import { runMutateTool } from './tools/escape/run-mutate.js';

// .env.local takes precedence over .env (standard local-override convention)
if (existsSync('.env.local')) {
  loadEnv({ path: '.env.local' });
}
loadEnv();

const config = loadConfig(process.env);
const factory = new CustomerFactory(config);
const schemaCache = SchemaCache.fromGenerated();
const registry = new ToolRegistry({
  dangerZoneEnableWrites: config.dangerZoneEnableWrites,
});

// Register resource tools
const resourceModules = [
  customerTools,
  campaignTools,
  campaignBudgetTools,
  adGroupTools,
  adGroupAdTools,
  adGroupCriterionTools,
  campaignCriterionTools,
  assetTools,
  assetGroupTools,
  conversionActionTools,
  audienceTools,
  labelTools,
  customerNegativeCriterionTools,
  sharedSetTools,
  recommendationTools,
];
for (const factoryFn of resourceModules) {
  for (const tool of factoryFn({
    factory,
    dangerZoneEnableWrites: config.dangerZoneEnableWrites,
  })) {
    registry.register(tool);
  }
}

// Register shortcut tools
registry.register(listAccountsTool({ factory }));
registry.register(getCampaignMetricsTool({ factory }));
registry.register(getKeywordPerformanceTool({ factory }));
registry.register(getSearchTermsTool({ factory }));
registry.register(getChangeHistoryTool({ factory }));
registry.register(keywordPlanIdeasTool({ factory }));
registry.register(describeResourceTool({ schemaCache }));

// Register escape hatches
registry.register(runGaqlTool({ factory, schemaCache }));
registry.register(runMutateTool({ factory }));

const server = new Server(
  { name: 'google-ads-mcp', version: '0.1.0' },
  { capabilities: { tools: {} } },
);

server.setRequestHandler(ListToolsRequestSchema, () => ({
  tools: registry.list().map((t) => ({
    name: t.name,
    description: t.description,
    inputSchema: zodToJsonSchema(t.inputSchema, {
      target: 'openApi3',
    }),
  })),
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  try {
    const result = await registry.call(name, args ?? {});
    return {
      content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
    };
  } catch (err) {
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              success: false,
              error: {
                code: 'TOOL_ERROR',
                message: err instanceof Error ? err.message : String(err),
              },
            },
            null,
            2,
          ),
        },
      ],
      isError: true,
    };
  }
});

const transport = new StdioServerTransport();
await server.connect(transport);
console.error(
  `google-ads-mcp running on stdio. Tools: ${registry.list().length}`,
);
