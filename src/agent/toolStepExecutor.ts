import * as vscode from 'vscode';
import { AgentMode, ChatMessage, ToolCall, ToolDefinition } from '../lmstudio/types';
import { DiffContentProvider } from './diffProvider';
import { ActivePersona } from './personas';
import { checkPersonaToolPolicy } from './personaPolicy';
import { isCommandAlwaysAllowed } from './permissions';
import { detectShellFileWrite, estimateResultingFileLines, extractMaxFileLinesLimit } from './ruleset';
import {
  DiffSummary,
  FileSnapshot,
  captureSnapshot,
  evaluateTerminalCommand,
  executeTool,
  isMutatingTool,
  openDiffPreview,
} from './tools';
import type { AgentCallbacks } from './loop';

export function trimOlderToolOutputs(messages: ChatMessage[], keepLatest = 2, maxChars = 400): ChatMessage[] {
  const toolIndices: number[] = [];
  for (let i = 0; i < messages.length; i++) {
    if (messages[i].role === 'tool') toolIndices.push(i);
  }
  if (toolIndices.length <= keepLatest) return messages;
  const keepSet = new Set(toolIndices.slice(-keepLatest));
  return messages.map((m, idx) => {
    if (m.role !== 'tool' || typeof m.content !== 'string') return m;
    const cap = keepSet.has(idx) ? 4500 : maxChars;
    if (m.content.length <= cap) return m;
    return { ...m, content: `${m.content.slice(0, cap)}\n...[trimmed tool output]` };
  });
}

export function handleLoadToolsCall(
  tc: ToolCall,
  parsedArgs: Record<string, unknown>,
  allowedToolMap: Map<string, ToolDefinition>,
  allToolNames: Set<string>,
  loadedToolNames: Set<string>,
  callbacks: AgentCallbacks
): ChatMessage {
  callbacks.onStatus('Loading requested tool schemas...');
  callbacks.onToolStart(tc, false);
  const rawList = Array.isArray(parsedArgs.tools) ? parsedArgs.tools : typeof parsedArgs.tools === 'string' ? [parsedArgs.tools] : [];
  const loadedNow: string[] = [];
  const blockedNow: string[] = [];
  const unknownNow: string[] = [];
  for (const item of rawList) {
    const name = String(item || '').trim();
    if (!name) continue;
    if (allowedToolMap.has(name)) { loadedToolNames.add(name); loadedNow.push(name); }
    else if (allToolNames.has(name)) blockedNow.push(name);
    else unknownNow.push(name);
  }
  const parts: string[] = [];
  if (loadedNow.length) parts.push(`Loaded full schemas for: ${loadedNow.join(', ')}. You can now call them directly.`);
  if (blockedNow.length) parts.push(`Blocked by current mode/persona policy: ${blockedNow.join(', ')}.`);
  if (unknownNow.length) parts.push(`Unknown tool(s): ${unknownNow.join(', ')}.`);
  const out = parts.join(' ') || 'No valid tool names provided.';
  callbacks.onToolFinish(tc.id, out);
  return { role: 'tool', tool_call_id: tc.id, name: tc.function.name, content: out };
}

export function evaluateToolApproval(
  mode: AgentMode,
  toolName: string,
  parsedArgs: Record<string, unknown>
): { needsApproval: boolean; isEscalation: boolean; guardrailReason?: string } {
  let needsApproval = mode === 'manual' && isMutatingTool(toolName);
  let isEscalation = false;
  let guardrailReason: string | undefined;

  if (toolName === 'run_terminal') {
    const cmdStr = String(parsedArgs.command || '');
    const guard = evaluateTerminalCommand(cmdStr, vscode.workspace.workspaceFolders?.[0]?.uri.fsPath);
    const maxLines = extractMaxFileLinesLimit();
    if (maxLines !== null && detectShellFileWrite(cmdStr)) {
      return { needsApproval: true, isEscalation: true, guardrailReason: `Shell file write detected while ${maxLines}-line file limit is active — approval required.` };
    }
    if (guard.tier === 'safe_project' || isCommandAlwaysAllowed(cmdStr)) needsApproval = false;
    else if (guard.tier === 'outside_project_escalate') return { needsApproval: true, isEscalation: true, guardrailReason: guard.reason };
    else if (guard.tier === 'requires_approval') { needsApproval = true; guardrailReason = guard.reason; }
  } else if (toolName === 'git_push') {
    return { needsApproval: true, isEscalation: true, guardrailReason: 'Pushing to remote repository always requires human confirmation' };
  } else if (toolName === 'create_file' || toolName === 'edit_file' || toolName === 'replace_lines') {
    const maxLines = extractMaxFileLinesLimit();
    const resultingLines = maxLines !== null ? estimateResultingFileLines(toolName, parsedArgs) : null;
    if (maxLines !== null && resultingLines !== null && resultingLines > maxLines) {
      return { needsApproval: true, isEscalation: true, guardrailReason: `Exceeds ${maxLines}-line file limit (${resultingLines} lines). Strong justification & user approval required.` };
    }
  }
  return { needsApproval, isEscalation, guardrailReason };
}

export async function executeApprovedToolCall(opts: {
  tc: ToolCall;
  parsedArgs: Record<string, unknown>;
  mode: AgentMode;
  persona?: ActivePersona | null;
  diffProvider: DiffContentProvider;
  callbacks: AgentCallbacks;
  turnSnapshots: FileSnapshot[];
}): Promise<{ output: string; approved: boolean }> {
  const { tc, parsedArgs, mode, persona, diffProvider, callbacks, turnSnapshots } = opts;

  const policyError = persona ? checkPersonaToolPolicy(persona.id, persona.policy, tc.function.name, parsedArgs) : null;
  if (policyError) {
    callbacks.onToolStart(tc, false);
    callbacks.onToolFinish(tc.id, policyError);
    return { output: policyError, approved: false };
  }

  const { needsApproval, isEscalation, guardrailReason } = evaluateToolApproval(mode, tc.function.name, parsedArgs);
  let previewDiff: DiffSummary | undefined;
  if (needsApproval) {
    callbacks.onStatus(isEscalation ? `Escalated for human approval: ${tc.function.name}` : `Waiting for approval: ${tc.function.name}`);
    previewDiff = await openDiffPreview(diffProvider, tc.id, tc.function.name, parsedArgs);
  } else {
    callbacks.onStatus(`Running ${tc.function.name}...`);
  }
  callbacks.onToolStart(tc, needsApproval, previewDiff, guardrailReason, isEscalation);

  let approved = true;
  if (needsApproval) {
    approved = await callbacks.requestApproval(tc);
    diffProvider.clear(`empty_${tc.id}`);
    diffProvider.clear(`proposed_${tc.id}`);
  }
  let output: string;
  let appliedDiff: DiffSummary | undefined;
  if (!approved) {
    output = 'Action rejected by user.';
  } else {
    callbacks.onStatus(`Applying ${tc.function.name}...`);
    const snap = await captureSnapshot(tc.function.name, parsedArgs);
    if (snap) turnSnapshots.push(snap);
    const res = await executeTool(tc.function.name, parsedArgs, tc.id, (chunk) => callbacks.onToolOutput?.(tc.id, chunk));
    output = res.output;
    appliedDiff = res.diff;
  }
  callbacks.onToolFinish(tc.id, output, appliedDiff);
  return { output, approved };
}
