import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { LMStudioClient } from '../lmstudio/client';
import { AgentMode, ChatMessage, MethodologyMode, TokenUsage, ToolCall } from '../lmstudio/types';
import { getMethodologyPromptNote } from './methodology';
import { getWorkspaceSummary } from './context';
import { DiffContentProvider } from './diffProvider';
import { appendWorkLog } from './scratchpad';
import { detectShellFileWrite, estimateResultingFileLines, extractMaxFileLinesLimit, readGuidanceTextSync } from './ruleset';
import { ActivePersona } from './personas';
import {
  DiffSummary,
  FileSnapshot,
  captureSnapshot,
  evaluateTerminalCommand,
  executeTool,
  ALL_TOOLS,
  LOAD_TOOLS_DEF,
  getToolCatalogPrompt,
  getToolsForMode,
  isMutatingTool,
  openDiffPreview,
} from './tools';

export interface AgentCallbacks {
  onStatus: (status: string) => void;
  onReasoning: (delta: string) => void;
  onToken: (delta: string) => void;
  onAssistantTurnEnd: (content: string) => void;
  onToolStart: (call: ToolCall, requiresApproval: boolean, previewDiff?: DiffSummary, guardrailReason?: string, isEscalation?: boolean) => void;
  onToolFinish: (callId: string, result: string, diff?: DiffSummary) => void;
  onSnapshots: (snapshots: FileSnapshot[]) => void;
  onUsage: (usage: TokenUsage) => void;
  requestApproval: (call: ToolCall) => Promise<boolean>;
}


function readCustomSystemInstructions(): string {
  const parts: string[] = [];
  const globalCustom = (
    vscode.workspace.getConfiguration('studioCompanion').get<string>('customSystemPrompt') || ''
  ).trim();
  if (globalCustom) {
    parts.push(`Global Custom Instructions:\n${globalCustom}`);
  }

  const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (root) {
    const cfgPromptPath = path.join(root, '.studio_companion', 'config', 'system_prompt.md');
    const legacyPromptPath = path.join(root, '.studio_companion', 'system_prompt.md');
    const projectPromptPath = fs.existsSync(cfgPromptPath) ? cfgPromptPath : legacyPromptPath;
    try {
      if (fs.existsSync(projectPromptPath)) {
        const text = fs.readFileSync(projectPromptPath, 'utf8').trim();
        if (text) {
          parts.push(`Project Instructions (.studio_companion/config/system_prompt.md):\n${text}`);
        }
      }
    } catch {
      // Ignore unreadable project system prompt
    }
  }
  return parts.join('\n\n');
}

export function buildSystemPrompt(
  mode: AgentMode,
  methodology: MethodologyMode = 'standard',
  persona?: ActivePersona | null
): ChatMessage {
  const modeNote =
    mode === 'readonly'
      ? 'You are in ASK (READ-ONLY) mode. Do not attempt to edit files or run commands; explain changes in chat instead.'
      : mode === 'auto' || mode === 'express'
        ? 'You are in autonomous execution mode. Edits and commands execute immediately.'
        : 'You are in AGENT (MANUAL) mode. File edits and commands require user approval.';

  const methNote = getMethodologyPromptNote(methodology);

  return {
    role: 'system',
    content: [
      'You are Studio Companion, a local coding agent inside VS Code supporting all programming languages.',
      persona
        ? `=== ACTIVE PERSONA (#${persona.id} · ${persona.name}) ===\n${persona.prompt}\nAdopt this persona's role, perspective, priorities, and instructions for this turn while following project guidance and workspace rules.`
        : '',
      modeNote,
      methNote,
      'Prefer get_symbols + read_file before editing, and prefer replace_lines or edit_file for targeted changes.',
      'Use git tools (git_status, git_diff, git_log, git_create_branch, git_commit) proactively to inspect repo state, branch, and commit clean milestones; only git_push requires human approval.',
      readCustomSystemInstructions(),
      (() => { const g = readGuidanceTextSync(); return g ? `Project Guidance (.studio_companion/scratch_pad/guidance.md):\n${g}` : ''; })(),
      getToolCatalogPrompt(mode === 'readonly'),
      getWorkspaceSummary(),
    ]
      .filter(Boolean)
      .join('\n\n'),
  };
}

export async function runAgentLoop(
  client: LMStudioClient,
  diffProvider: DiffContentProvider,
  modelId: string,
  mode: AgentMode,
  history: ChatMessage[],
  signal: AbortSignal,
  callbacks: AgentCallbacks,
  methodology: MethodologyMode = 'standard',
  persona?: ActivePersona | null
): Promise<ChatMessage[]> {
  const maxSteps =
    vscode.workspace.getConfiguration('studioCompanion').get<number>('maxAgentSteps') ?? 12;

  const allowedTools = getToolsForMode(mode === 'readonly');
  const allowedToolMap = new Map(allowedTools.map((t) => [t.function.name, t]));
  const allToolNames = new Set(ALL_TOOLS.map((t) => t.function.name));
  const loadedToolNames = new Set<string>();
  const getActiveTools = () => [
    LOAD_TOOLS_DEF,
    ...Array.from(loadedToolNames)
      .map((name) => allowedToolMap.get(name))
      .filter((t): t is NonNullable<typeof t> => Boolean(t)),
  ];
  const systemPrompt = buildSystemPrompt(mode, methodology, persona);
  const messages: ChatMessage[] = [systemPrompt, ...history];
  const turnSnapshots: FileSnapshot[] = [];

  for (let step = 0; step < maxSteps; step++) {
    if (signal.aborted) break;

    callbacks.onStatus(`Step ${step + 1}/${maxSteps} · Thinking...`);

    const { content, toolCalls, usage } = await client.streamChat(
      modelId,
      messages,
      getActiveTools(),
      signal,
      callbacks.onToken,
      callbacks.onReasoning
    );

    if (usage) {
      callbacks.onUsage(usage);
    }

    const assistantMsg: ChatMessage = {
      role: 'assistant',
      content: content || null,
      ...(toolCalls.length > 0 ? { tool_calls: toolCalls } : {}),
    };
    messages.push(assistantMsg);
    history.push(assistantMsg);
    callbacks.onAssistantTurnEnd(content);

    if (toolCalls.length === 0) {
      break;
    }

    for (const tc of toolCalls) {
      if (signal.aborted) break;

      const parsedArgs = safeParseArgs(tc.function.arguments);

      if (tc.function.name === 'load_tools') {
        callbacks.onStatus('Loading requested tool schemas...');
        callbacks.onToolStart(tc, false);
        const rawList = Array.isArray(parsedArgs.tools)
          ? parsedArgs.tools
          : typeof parsedArgs.tools === 'string'
            ? [parsedArgs.tools]
            : [];
        const loadedNow: string[] = [];
        const blockedNow: string[] = [];
        const unknownNow: string[] = [];
        for (const item of rawList) {
          const name = String(item || '').trim();
          if (!name) continue;
          if (allowedToolMap.has(name)) {
            loadedToolNames.add(name);
            loadedNow.push(name);
          } else if (allToolNames.has(name)) {
            blockedNow.push(name);
          } else {
            unknownNow.push(name);
          }
        }
        const parts: string[] = [];
        if (loadedNow.length > 0) {
          parts.push(`Loaded full schemas for: ${loadedNow.join(', ')}. You can now call them directly.`);
        }
        if (blockedNow.length > 0) {
          parts.push(`Blocked in Ask (Read-Only) mode: ${blockedNow.join(', ')}.`);
        }
        if (unknownNow.length > 0) {
          parts.push(`Unknown tool(s): ${unknownNow.join(', ')}.`);
        }
        const out = parts.join(' ') || 'No valid tool names provided.';
        callbacks.onToolFinish(tc.id, out);
        const toolMsg: ChatMessage = {
          role: 'tool',
          tool_call_id: tc.id,
          name: tc.function.name,
          content: out,
        };
        messages.push(toolMsg);
        history.push(toolMsg);
        continue;
      }

      // If model invoked an allowed tool directly from the catalog, also register its schema
      if (allowedToolMap.has(tc.function.name)) {
        loadedToolNames.add(tc.function.name);
      }
      const isMutating = isMutatingTool(tc.function.name);

      if (mode === 'readonly' && isMutating) {
        callbacks.onToolStart(tc, false);
        const blocked = 'Blocked: Studio Companion is in Ask (Read-Only) mode.';
        callbacks.onToolFinish(tc.id, blocked);
        const toolMsg: ChatMessage = {
          role: 'tool',
          tool_call_id: tc.id,
          name: tc.function.name,
          content: blocked,
        };
        messages.push(toolMsg);
        history.push(toolMsg);
        continue;
      }

      let needsApproval = mode === 'manual' && isMutating;
      let guardrailReason: string | undefined;
      let isEscalation = false;

      if (tc.function.name === 'run_terminal') {
        const cmdStr = String(parsedArgs.command || '');
        const wsRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
        const guard = evaluateTerminalCommand(cmdStr, wsRoot);
        const maxLines = extractMaxFileLinesLimit();
        if (maxLines !== null && detectShellFileWrite(cmdStr)) {
          needsApproval = true;
          isEscalation = true;
          guardrailReason = `Shell file write detected while ${maxLines}-line file limit is active — approval required.`;
        } else if (guard.tier === 'safe_project') {
          needsApproval = false;
        } else if (guard.tier === 'outside_project_escalate') {
          needsApproval = true;
          isEscalation = true;
          guardrailReason = guard.reason;
        } else if (guard.tier === 'requires_approval') {
          needsApproval = true;
          guardrailReason = guard.reason;
        }
      } else if (tc.function.name === 'git_push') {
        needsApproval = true;
        isEscalation = true;
        guardrailReason = 'Pushing to remote repository always requires human confirmation';
      } else if (
        tc.function.name === 'create_file' ||
        tc.function.name === 'edit_file' ||
        tc.function.name === 'replace_lines'
      ) {
        const maxLines = extractMaxFileLinesLimit();
        if (maxLines !== null) {
          const resultingLines = estimateResultingFileLines(tc.function.name, parsedArgs);
          if (resultingLines !== null && resultingLines > maxLines) {
            needsApproval = true;
            isEscalation = true;
            guardrailReason = `Exceeds ${maxLines}-line file limit (${resultingLines} lines). Strong justification & user approval required.`;
          }
        }
      }

      let previewDiff: DiffSummary | undefined;
      if (needsApproval) {
        callbacks.onStatus(
          isEscalation
            ? `Escalated for human approval: ${tc.function.name}`
            : `Waiting for approval: ${tc.function.name}`
        );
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
        const res = await executeTool(tc.function.name, parsedArgs);
        output = res.output;
        appliedDiff = res.diff;
      }

      callbacks.onToolFinish(tc.id, output, appliedDiff);
      void appendWorkLog({
        phase: mode.toUpperCase(),
        action: `Tool ${tc.function.name}`,
        detail: `args=${tc.function.arguments || '{}'}\nresult=${output.slice(0, 260)}`,
      });

      const toolMsg: ChatMessage = {
        role: 'tool',
        tool_call_id: tc.id,
        name: tc.function.name,
        content: output,
      };
      messages.push(toolMsg);
      history.push(toolMsg);
    }
  }

  if (turnSnapshots.length > 0) {
    callbacks.onSnapshots(turnSnapshots);
  }

  return history;
}

function safeParseArgs(raw: string): Record<string, unknown> {
  try {
    return JSON.parse(raw || '{}') as Record<string, unknown>;
  } catch {
    return {};
  }
}
