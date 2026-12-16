import { getRuntimeHost } from '../host/runtimeHost';
import * as fs from 'fs';
import * as path from 'path';
import { AgentMode } from '../../infra/llm/types';
import { isCommandAlwaysAllowed } from './permissions';
import { isSensitiveFilePath } from './secretGuard';
import { evaluateTerminalCommand } from './terminalGuardrails';
import { isMutatingTool } from '../../tools/toolSchemas';
import { CapabilityScope, defaultToolRegistry } from '../../tools/registry';
import { isOutsideProjectPath } from '../../tools/toolStepExecutor';

export type DecisionOutcome = 'allow' | 'ask' | 'deny' | 'escalate';

export interface DecisionResult {
  outcome: DecisionOutcome;
  reason?: string;
}

export interface ToolDecisionContext {
  mode: AgentMode;
  toolName: string;
  args: Record<string, unknown>;
  workspaceRoot?: string;
  capability?: CapabilityScope;
}

interface PermissionsPolicyFile {
  allow?: string[];
  ask?: string[];
  deny?: string[];
  escalate?: string[];
}

function readPolicyRuleOutcome(root: string | undefined, keys: string[]): DecisionOutcome | null {
  if (!root) return null;
  const full = path.join(root, '.studio_companion', 'config', 'permissions.json');
  try {
    if (!fs.existsSync(full)) return null;
    const parsed = JSON.parse(fs.readFileSync(full, 'utf8')) as PermissionsPolicyFile;
    const match = (list?: string[]) => Array.isArray(list) && keys.some((k) => list.includes(k));
    if (match(parsed.deny)) return 'deny';
    if (match(parsed.escalate)) return 'escalate';
    if (match(parsed.ask)) return 'ask';
    if (match(parsed.allow)) return 'allow';
  } catch { /* ignore invalid permissions.json */ }
  return null;
}

export class DecisionEngine {
  evaluateTool(ctx: ToolDecisionContext): DecisionResult {
    const { mode, toolName, args } = ctx;
    const root = ctx.workspaceRoot ?? getRuntimeHost().getWorkspaceRoot();
    const relPath = String(args.path ?? args.file_path ?? '').trim();
    const regEntry = defaultToolRegistry.get(toolName);
    const capability = ctx.capability ?? regEntry?.capability;

    if (relPath && isSensitiveFilePath(relPath) && (toolName === 'create_file' || toolName === 'edit_file' || toolName === 'replace_lines')) {
      return { outcome: 'deny', reason: `Blocked: "${relPath}" is a protected secret/sensitive file.` };
    }

    const policyKeys = [toolName, capability, regEntry?.mcpServer ? `mcp:${regEntry.mcpServer}` : undefined].filter((x): x is string => Boolean(x));
    const customRule = readPolicyRuleOutcome(root, policyKeys);
    if (customRule) return { outcome: customRule, reason: `Matched permissions.json policy for ${toolName}` };

    if (toolName === 'run_terminal') {
      const cmdStr = String(args.command || '');
      const guard = evaluateTerminalCommand(cmdStr, root);
      if (guard.tier === 'outside_project_escalate') return { outcome: 'escalate', reason: guard.reason };
      if (guard.tier === 'requires_approval' && !isCommandAlwaysAllowed(cmdStr)) return { outcome: 'ask', reason: guard.reason };
      if (guard.tier === 'safe_project' || isCommandAlwaysAllowed(cmdStr)) return { outcome: 'allow' };
    }

    if (toolName === 'git_push') {
      return { outcome: 'escalate', reason: 'Pushing to remote repository always requires human confirmation' };
    }

    if ((toolName === 'create_file' || toolName === 'edit_file' || toolName === 'replace_lines') && isOutsideProjectPath(relPath, root)) {
      return { outcome: 'escalate', reason: 'Creating or modifying files outside the project directory requires human approval' };
    }

    if (capability === 'mcp:write' || (regEntry?.category === 'extension' && regEntry.mutating)) {
      return { outcome: 'ask', reason: `MCP mutating tool (${regEntry?.mcpServer || toolName}) requires confirmation` };
    }

    if (mode === 'manual' && isMutatingTool(toolName)) {
      return { outcome: 'ask', reason: `Manual mode requires approval for ${toolName}` };
    }
    return { outcome: 'allow' };
  }
}

export const defaultDecisionEngine = new DecisionEngine();
