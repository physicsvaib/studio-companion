# Directory: src/infra/mcp

Intent: Holds 3 module(s) under `src/infra/mcp`. Read individual files only when editing them.

- **mcpManager.ts** (161L) — Manages Model Context Protocol (MCP) server connections, configurations, and provides default tool registries for external tools.
  - Exports: `McpManager`, `defaultMcpManager`
  - Calls: `../storage/workspaceRoot`, `../storage/companionPaths`, `../../tools/registry`, `../../core/logging/logger`, `./mcpStdioClient`, `./mcpTypes`
- **mcpStdioClient.ts** (124L) — Handles standard input/output and HTTP client connections for interacting with Model Context Protocol servers.
  - Exports: `connectStdioMcp`, `connectHttpMcp`
  - Calls: `./mcpTypes`
- **mcpTypes.ts** (57L) — Defines TypeScript interfaces for MCP server configurations, remote tools, prompts, resources, and client handles.
  - Exports: `McpServerConfig`, `McpConfigFile`, `McpRemoteTool`, `McpPromptInfo`, `McpResourceInfo`, `McpServerStatus`
