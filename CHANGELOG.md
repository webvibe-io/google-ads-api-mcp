# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Initial MVP release.
- 15 hand-rolled resource tools (read + write actions, write gated behind DANGER_ZONE_ENABLE_WRITES env flag).
- 7 specialized read shortcuts including Keyword Planner, change history, schema introspection.
- Two escape hatches: `run_gaql` (read) and `run_mutate` (write).
- Build-time schema cache from `GoogleAdsFieldService`.
- Stdio MCP transport, single-user, OAuth refresh token auth.
- Per-call `dryRun=true` default for all mutate operations.
