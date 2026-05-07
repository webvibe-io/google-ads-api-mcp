# google-ads-api-mcp

A Node.js + TypeScript [Model Context Protocol (MCP)](https://modelcontextprotocol.io) server that exposes the full Google Ads API surface to Claude (Code, Desktop) and other MCP clients, built on top of the [`google-ads-api`](https://github.com/Opteo/google-ads-api) (Opteo) client. It supports both read and write operations across the most common Google Ads resources, with two GAQL/mutate escape hatches for advanced cases. Write operations are gated behind a runtime "Danger Zone" toggle and a per-call `dryRun` flag, so by default the server is read-only and safe to run against production accounts.

## Status

Early development — design phase. See repository for progress.

## License

[MIT](./LICENSE) © WebVibe IO
