export interface McpServerConfig {
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  url?: string;
  headers?: Record<string, string>;
  disabled?: boolean;
  autoApprove?: boolean;
}

export interface McpConfigFile {
  mcpServers?: Record<string, McpServerConfig>;
}

export interface McpRemoteTool {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
  annotations?: {
    readOnlyHint?: boolean;
    destructiveHint?: boolean;
  };
}

export interface McpPromptInfo {
  name: string;
  description?: string;
  arguments?: Array<{ name: string; description?: string; required?: boolean }>;
}

export interface McpResourceInfo {
  uri: string;
  name: string;
  description?: string;
  mimeType?: string;
}

export interface McpServerStatus {
  name: string;
  transport: 'stdio' | 'http';
  connected: boolean;
  toolCount: number;
  promptCount?: number;
  resourceCount?: number;
  error?: string;
}

export interface McpClientHandle {
  listTools(): Promise<McpRemoteTool[]>;
  callTool(name: string, args: Record<string, unknown>): Promise<string>;
  listPrompts?(): Promise<McpPromptInfo[]>;
  getPrompt?(name: string, args?: Record<string, string>): Promise<string>;
  listResources?(): Promise<McpResourceInfo[]>;
  readResource?(uri: string): Promise<string>;
  dispose(): void;
}
