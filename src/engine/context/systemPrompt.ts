import { DevelopmentGranularity } from '../../core/config/contextConfigTypes';
import { readGuidanceTextSync, readRulesTextSync } from '../../core/config/ruleset';
import { getEffectiveMaxFileLines } from '../../core/permissions/fileLimitGuard';
import { AgentMode, ChatMessage, MethodologyMode } from '../../infra/llm/types';
import { readProjectPadIndexSync } from '../../infra/storage/projectPad';
import { isPathAllowedByGlobs } from '../../personas/personaPolicy';
import { ActivePersona } from '../../personas/personas';
import { getToolCatalogPrompt } from '../../tools/tools';
import { buildUddModeNote } from '../modes/udd/uddPrompt';
import { getMethodologyPromptNote } from '../routing/methodology';
import { getWorkspaceSummary } from './context';
import { readCompletedRecordDigest, readCustomSystemInstructions, readRecentScratchDigest } from './systemPromptContext';

function getGranularityNote(granularity: DevelopmentGranularity): string {
  if (granularity === 3) {
    return 'Development Granularity (Batch): You may implement multiple related files or larger modules in a single step when context budget allows.';
  }
  if (granularity === 2) {
    return 'Development Granularity (Balanced): Group 1–2 closely related small edits per step while keeping each step concise and verifiable.';
  }
  return 'Development Granularity (Small & Fast Feedback): Prefer ONE small, focused file or targeted edit per step. Keep responses concise, verify incrementally, and avoid large multi-file dumps in one turn.';
}

function resolveModeNote(mode: AgentMode): string {
  if (mode === 'udd') return buildUddModeNote();
  if (mode === 'readonly') {
    return 'You are in ASK (READ-ONLY) mode. Do not attempt to edit files or run commands; explain changes in chat instead.';
  }
  if (mode === 'auto' || mode === 'express' || mode === 'harness' || mode === 'probe') {
    return 'You are in autonomous execution mode. Edits and commands execute immediately.';
  }
  return 'You are in AGENT (MANUAL) mode. File edits and commands require user approval.';
}

export function buildSystemPrompt(
  mode: AgentMode,
  methodology: MethodologyMode = 'standard',
  persona?: ActivePersona | null,
  gitAvailable = true,
  disableTools = false,
  developmentGranularity: DevelopmentGranularity = 1
): ChatMessage {
  const designRules = readRulesTextSync();
  if (disableTools) {
    return {
      role: 'system',
      content: [
        'You are Studio Companion, a helpful local coding assistant inside VS Code.',
        persona ? `=== ACTIVE PERSONA (#${persona.id} · ${persona.name}) ===\n${persona.prompt}` : '',
        'Answer the user directly, accurately, and concisely. Do not invent unrequested code, files, or test cases.',
        readCompletedRecordDigest('user_queries.md', 'completed.md'),
        readProjectPadIndexSync().slice(0, 1800),
        designRules ? `Project Design Guide (.studio_companion/config/rules.md):\n${designRules}` : '',
        readCustomSystemInstructions(),
      ].filter(Boolean).join('\n\n'),
    };
  }

  const guidance = readGuidanceTextSync();
  const canReadProjectPad = !persona?.policy?.readablePaths || isPathAllowedByGlobs('.studio_companion/scratch_pad/project_pad/_index.md', persona.policy.readablePaths);
  const projectPadIndex = canReadProjectPad ? readProjectPadIndexSync() : '';
  const maxFileLines = getEffectiveMaxFileLines();
  const osShellHint = process.platform === 'win32'
    ? 'Host OS is Windows (cmd.exe/PowerShell). Use Windows-compatible commands (e.g., dir, type, findstr, or cross-platform node/python scripts) instead of Unix-only commands like ls/grep/cat/rm.'
    : `Host OS is ${process.platform === 'darwin' ? 'macOS' : 'Linux'} (POSIX shell).`;

  return {
    role: 'system',
    content: [
      'You are Studio Companion, a local coding agent inside VS Code supporting all programming languages.',
      persona ? `=== ACTIVE PERSONA (#${persona.id} · ${persona.name}) ===\n${persona.prompt}\nAdopt this persona's role, perspective, priorities, and instructions for this turn while following project guidance and workspace rules.` : '',
      resolveModeNote(mode),
      getGranularityNote(developmentGranularity),
      getMethodologyPromptNote(methodology),
      `Max File Length Rule: Keep every code file under ${maxFileLines} lines (studioCompanion.maxFileLines). When a file approaches ${maxFileLines} lines, split it into smaller cohesive modules or helpers.`,
      'One-Feature Focus Rule: Focus on ONE cohesive task or feature slice at a time, keeping directly related setup or cohesive parts together. Never bundle unrelated features or cast a wide sweep across unrelated files in one pass.',
      'Cognitive Flow & Separation of Concerns: Keep functions short (~15-25 lines) at a single level of abstraction by keeping the happy path unindented with early-return guard clauses (no `else` after `return`/`raise`) and extracting inner branches/loops into named helpers—never dump validation, I/O, and error mapping into one method. Every function/class must do ONLY what its name promises, using straightforward, predictable code.',
      'Code Clarity & Zero-Comment Rule: NEVER write comments (//, /* */, #) or docstrings / JSDoc ("""...""", \'\'\'...\'\'\', /** ... */, ///) in generated code. Use clear variable, function, and class names so code is self-documenting without any comments or docstrings.',
      'Engineering Principles (All Modes): (1) Habit Hooks & Cohesion — never game line/lint limits by splitting functions arbitrarily or naming helpers with "And"; decompose by domain responsibility. (2) No Shortcuts — never add eslint-disable, @ts-ignore, # noqa, or empty catch/except blocks, and never write constant-returning or theater tests; test real behavior. (3) Features vs. Futures — work in small verifiable increments and consolidate/refactor between features ("wipe the knife") to preserve optionality. (4) Domain Language & Seams — use ubiquitous domain terms in symbol names and isolate volatile I/O, storage, and UI behind thin seams.',
      'If [WORKSPACE GROUNDING] is present, use those pre-loaded files, project_index (.studio_companion/scratch_pad/project_index/_index.md), and test runner info directly without casting wide list_files sweeps or re-reading pre-loaded files. Start tasks with a brief 2-4 step plan, batch targeted reads, then create/edit code and verify with tests. Never ask the user to write/create code when you have tools.',
      'All file paths and run_terminal commands start in the open VS Code workspace root. For a project in a subdirectory (e.g. tictactoe/Cargo.toml), pass cwd: "tictactoe" to run_terminal or use "cd tictactoe && ..."—never cd to /home/... or absolute paths.',
      osShellHint,
      gitAvailable
        ? (mode === 'readonly'
          ? 'Git is available, but do NOT run git tools or tell the user to commit unless they explicitly ask about git. Never claim a git commit is required to build or run a project.'
          : 'Use git tools (git_status, git_diff, git_log, git_create_branch, git_commit) when modifying code or asked about git; only git_push requires human approval. Never claim a git commit is required to build or run a project.')
        : 'This workspace is NOT a git repository. Do not run git commands or initialize a git repository.',
      readCustomSystemInstructions(),
      designRules ? `Project Design Guide (.studio_companion/config/rules.md):\n${designRules}` : '',
      guidance ? `Project Guidance (.studio_companion/scratch_pad/guidance.md):\n${guidance}` : '',
      projectPadIndex ? `${projectPadIndex.slice(0, 2000)}` : '',
      canReadProjectPad ? readRecentScratchDigest() : '',
      getToolCatalogPrompt(mode === 'readonly', gitAvailable, persona?.policy?.tools),
      canReadProjectPad ? getWorkspaceSummary() : '',
    ].filter(Boolean).join('\n\n'),
  };
}
