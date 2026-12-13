import { ToolDefinition } from '../infra/llm/types';

export type CapabilityScope =
  | 'fs:read'
  | 'fs:write'
  | 'exec:shell'
  | 'git:read'
  | 'git:write'
  | 'analysis'
  | 'mcp:read'
  | 'mcp:write';

export interface ToolExecutionContext {
  callId?: string;
  onOutput?: (chunk: string) => void;
}

export interface ToolExecutionResult {
  output: string;
  mutated?: boolean;
}

export type ToolHandler = (
  args: Record<string, unknown>,
  ctx?: ToolExecutionContext
) => Promise<ToolExecutionResult>;

export interface RegisteredTool {
  schema: ToolDefinition;
  handler: ToolHandler;
  mutating?: boolean;
  category?: 'fs' | 'git' | 'terminal' | 'analysis' | 'extension';
  capability?: CapabilityScope;
  packId?: string;
  mcpServer?: string;
}

export interface ToolPack {
  id: string;
  tools: RegisteredTool[];
}

export class ToolRegistry {
  private readonly entries = new Map<string, RegisteredTool>();

  register(tool: RegisteredTool): void {
    this.entries.set(tool.schema.function.name, tool);
  }

  registerPack(pack: ToolPack): void {
    for (const tool of pack.tools) {
      this.register({ ...tool, packId: tool.packId ?? pack.id });
    }
  }

  unregisterPack(packId: string): number {
    let removed = 0;
    for (const [name, entry] of this.entries.entries()) {
      if (entry.packId === packId) {
        this.entries.delete(name);
        removed++;
      }
    }
    return removed;
  }

  get(name: string): RegisteredTool | undefined {
    return this.entries.get(name);
  }

  has(name: string): boolean {
    return this.entries.has(name);
  }

  listSchemas(): ToolDefinition[] {
    return Array.from(this.entries.values()).map((t) => t.schema);
  }

  listExtensionTools(readOnly = false): ToolDefinition[] {
    return Array.from(this.entries.values())
      .filter((t) => t.category === 'extension' && (!readOnly || !t.mutating))
      .map((t) => t.schema);
  }

  listNames(): string[] {
    return Array.from(this.entries.keys());
  }

  isMutating(name: string): boolean {
    return Boolean(this.entries.get(name)?.mutating);
  }
}

export const defaultToolRegistry = new ToolRegistry();
