import { getRuntimeHost } from '../../core/host/runtimeHost';
import * as fs from 'fs';
import * as path from 'path';
import { AgentMode, ChatMessage, MethodologyMode } from '../../infra/llm/types';
import { DevelopmentGranularity } from '../../core/config/contextConfigTypes';
import { getMethodologyPromptNote } from '../routing/methodology';
import { getWorkspaceSummary } from './context';
import { readProjectPadIndexSync } from '../../infra/storage/projectPad';
import { readGuidanceTextSync, readRulesTextSync } from '../../core/config/ruleset';
import { getEffectiveMaxFileLines } from '../../core/permissions/fileLimitGuard';
import { ActivePersona } from '../../personas/personas';
import { isPathAllowedByGlobs } from '../../personas/personaPolicy';
import { getToolCatalogPrompt } from '../../tools/tools';

function readRecentScratchDigest(): string {
  const root = getRuntimeHost().getWorkspaceRoot();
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
  const userQueries = readTail('user_queries.md', 1800);
  const completed = readTail('completed.md', 1200);
  const goal = readTail('goal.md', 400);
  const handoff = readTail('handoff.md', 600);
  const log = readTail('work_log.md', 700);
  if (userQueries) parts.push(`User Queries & Steering History (.studio_companion/scratch_pad/user_queries.md):\n${userQueries}`);
  if (completed) parts.push(`Completed Work Record (.studio_companion/scratch_pad/completed.md):\n${completed}`);
  if (goal) parts.push(`Current Goal:\n${goal}`);
  if (handoff) parts.push(`Active Handoff Tasks:\n${handoff}`);
  if (log) parts.push(`Recent Work Log:\n${log}`);
  return parts.join('\n\n');
}

function readCompletedRecordDigest(): string {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return '';
  try {
    const out: string[] = [];
    const qPath = path.join(root, '.studio_companion', 'scratch_pad', 'user_queries.md');
    if (fs.existsSync(qPath)) {
      const qt = fs.readFileSync(qPath, 'utf8').trim();
      if (qt && !/_None yet\._$/i.test(qt)) out.push(`User Queries & Steering History (.studio_companion/scratch_pad/user_queries.md):\n${qt.slice(-1800)}`);
    }
    const p = path.join(root, '.studio_companion', 'scratch_pad', 'completed.md');
    if (fs.existsSync(p)) {
      const t = fs.readFileSync(p, 'utf8').trim();
      if (t) out.push(`Completed Work Record (.studio_companion/scratch_pad/completed.md):\n${t.slice(-1200)}`);
    }
    return out.join('\n\n');
  } catch { return ''; }
}

function readCustomSystemInstructions(): string {
  const parts: string[] = [];
  const globalCustom = (getRuntimeHost().getSetting<string>('customSystemPrompt') || '').trim();
  if (globalCustom) parts.push(`Global Custom Instructions:\n${globalCustom}`);

  const root = getRuntimeHost().getWorkspaceRoot();
  if (root) {
    const cfgPromptPath = path.join(root, '.studio_companion', 'config', 'system_prompt.md');
    const legacyPromptPath = path.join(root, '.studio_companion', 'system_prompt.md');
    const projectPromptPath = fs.existsSync(cfgPromptPath) ? cfgPromptPath : legacyPromptPath;
    try {
      if (fs.existsSync(projectPromptPath)) {
        const text = fs.readFileSync(projectPromptPath, 'utf8').trim();
        if (text) parts.push(`Project Instructions (.studio_companion/config/system_prompt.md):\n${text}`);
      }
    } catch { /* ignore */ }
  }
  return parts.join('\n\n');
}

function getGranularityNote(granularity: DevelopmentGranularity): string {
  if (granularity === 3) {
    return 'Development Granularity (Batch): You may implement multiple related files or larger modules in a single step when context budget allows.';
  }
  if (granularity === 2) {
    return 'Development Granularity (Balanced): Group 1–2 closely related small edits per step while keeping each step concise and verifiable.';
  }
  return 'Development Granularity (Small & Fast Feedback): Prefer ONE small, focused file or targeted edit per step. Keep responses concise, verify incrementally, and avoid large multi-file dumps in one turn.';
}

export function buildSystemPrompt(
  mode: AgentMode,
  methodology: MethodologyMode = 'standard',
  persona?: ActivePersona | null,
  gitAvailable = true,
  disableTools = false,
  developmentGranularity: DevelopmentGranularity = 1
): ChatMessage {
  if (disableTools) {
    return {
      role: 'system',
      content: [
        'You are Studio Companion, a helpful local coding assistant inside VS Code.',
        persona ? `=== ACTIVE PERSONA (#${persona.id} · ${persona.name}) ===\n${persona.prompt}` : '',
        'Answer the user directly, accurately, and concisely. Do not invent unrequested code, files, or test cases.',
        readCompletedRecordDigest(),
        readProjectPadIndexSync().slice(0, 1800),
        readRulesTextSync() ? `Project Design Guide (.studio_companion/config/rules.md):\n${readRulesTextSync()}` : '',
        readCustomSystemInstructions(),
      ].filter(Boolean).join('\n\n'),
    };
  }

  const modeNote =
    mode === 'readonly'
      ? 'You are in ASK (READ-ONLY) mode. Do not attempt to edit files or run commands; explain changes in chat instead.'
      : mode === 'auto' || mode === 'express' || mode === 'harness' || mode === 'probe'
        ? 'You are in autonomous execution mode. Edits and commands execute immediately.'
        : 'You are in AGENT (MANUAL) mode. File edits and commands require user approval.';

  const guidance = readGuidanceTextSync();
  const designRules = readRulesTextSync();
  const canReadProjectPad = !persona?.policy?.readablePaths || isPathAllowedByGlobs('.studio_companion/scratch_pad/project_pad/_index.md', persona.policy.readablePaths);
  const projectPadIndex = canReadProjectPad ? readProjectPadIndexSync() : '';
  const personaTools = persona?.policy?.tools;
  const maxFileLines = getEffectiveMaxFileLines();
  const osShellHint = process.platform === 'win32'
    ? 'Host OS is Windows (cmd.exe/PowerShell). Use Windows-compatible commands (e.g., dir, type, findstr, or cross-platform node/python scripts) instead of Unix-only commands like ls/grep/cat/rm.'
    : `Host OS is ${process.platform === 'darwin' ? 'macOS' : 'Linux'} (POSIX shell).`;

  return {
    role: 'system',
    content: [
      'You are Studio Companion, a local coding agent inside VS Code supporting all programming languages.',
      persona
        ? `=== ACTIVE PERSONA (#${persona.id} · ${persona.name}) ===\n${persona.prompt}\nAdopt this persona\'s role, perspective, priorities, and instructions for this turn while following project guidance and workspace rules.`
        : '',
      modeNote,
      getGranularityNote(developmentGranularity),
      getMethodologyPromptNote(methodology),
      `Max File Length Rule: Keep every code file under ${maxFileLines} lines (studioCompanion.maxFileLines). When a file approaches ${maxFileLines} lines, split it into smaller cohesive modules or helpers.`,
      'One-Feature Focus Rule: Work strictly feature-by-feature on ONE small, logical slice at a time. Never cast a wider net across unrelated files or bundle multiple features into one pass.',
      'Cognitive Flow & Separation of Concerns: Keep functions short (~15-25 lines) at a single level of abstraction by keeping the happy path unindented with early-return guard clauses (no `else` after `return`/`raise`) and extracting inner branches/loops into named helpers—never dump validation, I/O, and error mapping into one method. Every function/class must do ONLY what its name promises, using straightforward, predictable code.',
      'Code Clarity & Zero-Comment Rule: NEVER write comments (//, /* */, #) or docstrings / JSDoc ("""...""", \'\'\'...\'\'\', /** ... */, ///) in generated code. Use clear variable, function, and class names so code is self-documenting without any comments or docstrings.',
      'Engineering Principles (All Modes): (1) Habit Hooks & Cohesion — never game line/lint limits by splitting functions arbitrarily or naming helpers with "And"; decompose by domain responsibility. (2) No Shortcuts — never add eslint-disable, @ts-ignore, # noqa, or empty catch/except blocks, and never write constant-returning or theater tests; test real behavior. (3) Features vs. Futures — work in small verifiable increments and consolidate/refactor between features ("wipe the knife") to preserve optionality. (4) Domain Language & Seams — use ubiquitous domain terms in symbol names and isolate volatile I/O, storage, and UI behind thin seams.',
      'If [WORKSPACE GROUNDING] is present, use those pre-loaded files, project_index (.studio_companion/scratch_pad/project_index/_index.md), and test runner info directly without casting wide list_files sweeps or re-reading pre-loaded files. Start tasks with a brief 2-4 step plan, batch targeted reads, then create/edit code and verify with tests. Never ask the user to write/create code when you have tools.',
      'All file paths and run_terminal commands start in the open VS Code workspace root. For a project in a subdirectory (e.g. tictactoe/Cargo.toml), pass cwd: "tictactoe" to run_terminal or use "cd tictactoe && ..."—never cd to /home/... or absolute paths.',
      osShellHint,
      gitAvailable
        ? 'Use git tools (git_status, git_diff, git_log, git_create_branch, git_commit) proactively to inspect repo state, branch, and commit clean milestones; only git_push requires human approval.'
        : 'This workspace is NOT a git repository. Do not run git commands or initialize a git repository.',
      readCustomSystemInstructions(),
      designRules ? `Project Design Guide (.studio_companion/config/rules.md):\n${designRules}` : '',
      guidance ? `Project Guidance (.studio_companion/scratch_pad/guidance.md):\n${guidance}` : '',
      projectPadIndex ? `${projectPadIndex.slice(0, 2000)}` : '',
      canReadProjectPad ? readRecentScratchDigest() : '',
      getToolCatalogPrompt(mode === 'readonly', gitAvailable, personaTools),
      canReadProjectPad ? getWorkspaceSummary() : '',
    ].filter(Boolean).join('\n\n'),
  };
}
