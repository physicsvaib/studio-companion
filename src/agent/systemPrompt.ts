import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { AgentMode, ChatMessage, MethodologyMode } from '../lmstudio/types';
import { getMethodologyPromptNote } from './methodology';
import { getWorkspaceSummary } from './context';
import { readProjectPadIndexSync } from './projectPad';
import { readGuidanceTextSync } from './ruleset';
import { ActivePersona } from './personas';
import { isPathAllowedByGlobs } from './personaPolicy';
import { getToolCatalogPrompt } from './tools';

function readRecentScratchDigest(): string {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!root) return '';
  const parts: string[] = [];
  const readTail = (rel: string, limit: number) => {
    try {
      const p = path.join(root, '.studio_companion', 'scratch_pad', rel);
      if (!fs.existsSync(p)) return '';
      const t = fs.readFileSync(p, 'utf8').trim();
      if (!t || /^#[^\n]+\n+_(None yet|No pending tasks|Not selected)\._$/i.test(t)) return '';
      return t.length > limit ? t.slice(-limit) : t;
    } catch { return ''; }
  };
  const goal = readTail('goal.md', 400);
  const handoff = readTail('handoff.md', 600);
  const log = readTail('work_log.md', 700);
  if (goal) parts.push(`Current Goal:\n${goal}`);
  if (handoff) parts.push(`Active Handoff Tasks:\n${handoff}`);
  if (log) parts.push(`Recent Work Log:\n${log}`);
  return parts.join('\n\n');
}

function readCustomSystemInstructions(): string {
  const parts: string[] = [];
  const globalCustom = (vscode.workspace.getConfiguration('studioCompanion').get<string>('customSystemPrompt') || '').trim();
  if (globalCustom) parts.push(`Global Custom Instructions:\n${globalCustom}`);

  const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (root) {
    const cfgPromptPath = path.join(root, '.studio_companion', 'config', 'system_prompt.md');
    const legacyPromptPath = path.join(root, '.studio_companion', 'system_prompt.md');
    const projectPromptPath = fs.existsSync(cfgPromptPath) ? cfgPromptPath : legacyPromptPath;
    try {
      if (fs.existsSync(projectPromptPath)) {
        const text = fs.readFileSync(projectPromptPath, 'utf8').trim();
        if (text) parts.push(`Project Instructions (.studio_companion/config/system_prompt.md):\n${text}`);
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
  persona?: ActivePersona | null,
  gitAvailable = true,
  disableTools = false
): ChatMessage {
  if (disableTools) {
    return {
      role: 'system',
      content: [
        'You are Studio Companion, a helpful local coding assistant inside VS Code.',
        persona ? `=== ACTIVE PERSONA (#${persona.id} · ${persona.name}) ===\n${persona.prompt}` : '',
        'Answer the user directly, accurately, and concisely. Do not invent unrequested code, files, or test cases.',
        readCustomSystemInstructions(),
      ].filter(Boolean).join('\n\n'),
    };
  }

  const modeNote =
    mode === 'readonly'
      ? 'You are in ASK (READ-ONLY) mode. Do not attempt to edit files or run commands; explain changes in chat instead.'
      : mode === 'auto' || mode === 'express' || mode === 'harness'
        ? 'You are in autonomous execution mode. Edits and commands execute immediately.'
        : 'You are in AGENT (MANUAL) mode. File edits and commands require user approval.';

  const guidance = readGuidanceTextSync();
  const canReadProjectPad = !persona?.policy?.readablePaths || isPathAllowedByGlobs('.studio_companion/project_pad/_index.md', persona.policy.readablePaths);
  const projectPadIndex = canReadProjectPad ? readProjectPadIndexSync() : '';
  const personaTools = persona?.policy?.tools;

  return {
    role: 'system',
    content: [
      'You are Studio Companion, a local coding agent inside VS Code supporting all programming languages.',
      persona
        ? `=== ACTIVE PERSONA (#${persona.id} · ${persona.name}) ===\n${persona.prompt}\nAdopt this persona\'s role, perspective, priorities, and instructions for this turn while following project guidance and workspace rules.`
        : '',
      modeNote,
      getMethodologyPromptNote(methodology),
      'Prefer get_symbols + read_file before editing, and prefer replace_lines or edit_file for targeted changes.',
      'All file paths and run_terminal commands start in the open VS Code workspace root. For a project in a subdirectory (e.g. tictactoe/Cargo.toml), pass cwd: "tictactoe" to run_terminal or use "cd tictactoe && ..."—never cd to /home/... or absolute paths.',
      gitAvailable
        ? 'Use git tools (git_status, git_diff, git_log, git_create_branch, git_commit) proactively to inspect repo state, branch, and commit clean milestones; only git_push requires human approval.'
        : 'This workspace is NOT a git repository. Do not run git commands or initialize a git repository.',
      readCustomSystemInstructions(),
      guidance ? `Project Guidance (.studio_companion/scratch_pad/guidance.md):\n${guidance}` : '',
      projectPadIndex ? `${projectPadIndex.slice(0, 2000)}` : '',
      canReadProjectPad ? readRecentScratchDigest() : '',
      getToolCatalogPrompt(mode === 'readonly', gitAvailable, personaTools),
      canReadProjectPad ? getWorkspaceSummary() : '',
    ].filter(Boolean).join('\n\n'),
  };
}
