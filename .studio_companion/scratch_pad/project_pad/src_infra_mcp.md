# Directory: src/infra/mcp

Intent: Holds 8 module(s) under `src/infra/mcp`. Read individual files only when editing them.

- **mcpClientHandle.ts** (63L) — Defines JsonRpcResponse, RpcRequestFn, formatMcpCallResult, formatMcpPromptResult.
  - Exports: `JsonRpcResponse`, `RpcRequestFn`, `formatMcpCallResult`, `formatMcpPromptResult`, `formatMcpResourceResult`, `buildMcpClientHandle`
  - Calls: `./mcpTypes`
- **mcpConnector.ts** (48L) — Defines connectMcpServer.
  - Exports: `connectMcpServer`
  - Calls: `../../tools/registry`, `../../core/logging/logger`, `./mcpStdioClient`, `./mcpTypes`
- **mcpHttpClient.ts** (22L) — Defines connectHttpMcp.
  - Exports: `connectHttpMcp`
  - Calls: `./mcpTypes`, `./mcpClientHandle`
- **mcpManager.ts** (80L) — Defines McpManager, defaultMcpManager.
  - Exports: `McpManager`, `defaultMcpManager`
  - Calls: `../storage/workspaceRoot`, `../storage/companionPaths`, `../../tools/registry`, `./mcpTypes`, `./mcpStarterTemplates`, `./mcpConnector`
- **mcpStarterTemplates.ts** (62L) — Defines resolveMcpConfigPath, ensureMcpConfigFiles, readMcpConfigFile.
  - Exports: `resolveMcpConfigPath`, `ensureMcpConfigFiles`, `readMcpConfigFile`
  - Calls: `../storage/companionPaths`, `../../core/logging/logger`, `./mcpTypes`
- **mcpStdioClient.ts** (42L) — Defines connectStdioMcp.
  - Exports: `connectStdioMcp`
  - Calls: `./mcpTypes`, `./mcpClientHandle`, `./mcpStdioTransport`, `./mcpHttpClient`
- **mcpStdioTransport.ts** (69L) — Defines createStdioRpcTransport.
  - Exports: `createStdioRpcTransport`
  - Calls: `./mcpTypes`, `./mcpClientHandle`, `../../core/logging/logger`
- **mcpTypes.ts** (57L) — Defines McpServerConfig, McpConfigFile, McpRemoteTool, McpPromptInfo.
  - Exports: `McpServerConfig`, `McpConfigFile`, `McpRemoteTool`, `McpPromptInfo`, `McpResourceInfo`, `McpServerStatus`
