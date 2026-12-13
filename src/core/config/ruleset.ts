import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { LMStudioClient } from '../../infra/llm/client';
import { ChatMessage } from '../../infra/llm/types';
import { logInfo, logWarn } from '../logging/logger';
import { readScratchFile, writeScratchFile } from '../../infra/storage/scratchpad';

const RULESET_REL = ['.studio_companion', 'config', 'ruleset.md'];

export const DEFAULT_RULESET_TEMPLATE = `# Project Ruleset (Free-Flowing Natural Language)

Write any rules or constraints in plain English below. Studio Companion's pre-process step will distill them + stack best practices into .studio_companion/scratch_pad/guidance.md.

Example rules (edit or replace freely):
- Keep files modular and concise; no file should exceed 100 lines unless there is a strong reason and I approve it.
- Prefer clean, readable code with explicit error handling and no silent catches.
`;

export function getRulesetUri(): vscode.Uri | null {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri;
  if (!root) return null;
  return vscode.Uri.joinPath(root, ...RULESET_REL);
}

export async function ensureRulesetFile(initialContent = DEFAULT_RULESET_TEMPLATE): Promise<vscode.Uri | null> {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri;
  if (!root) return null;
  const dirUri = vscode.Uri.joinPath(root, '.studio_companion', 'config');
  const fileUri = vscode.Uri.joinPath(root, ...RULESET_REL);
  try {
    await vscode.workspace.fs.createDirectory(dirUri);
    try {
      await vscode.workspace.fs.stat(fileUri);
    } catch {
      await vscode.workspace.fs.writeFile(fileUri, Buffer.from(initialContent, 'utf8'));
    }
    return fileUri;
  } catch (err) {
    logWarn('Ruleset', 'Failed ensuring ruleset.md', err);
    return null;
  }
}

let rulesetCache: { path: string; at: number; text: string } | null = null;
export function readRulesetTextSync(): string {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!root) return '';
  const filePath = path.join(root, ...RULESET_REL);
  const now = Date.now();
  if (rulesetCache && rulesetCache.path === filePath && now - rulesetCache.at < 2000) return rulesetCache.text;
  try {
    const text = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8').trim() : '';
    rulesetCache = { path: filePath, at: now, text };
    return text;
  } catch { return ''; }
}

let guidanceCache: { path: string; at: number; text: string } | null = null;
export function readGuidanceTextSync(): string {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!root) return '';
  const filePath = path.join(root, '.studio_companion', 'scratch_pad', 'guidance.md');
  const now = Date.now();
  if (guidanceCache && guidanceCache.path === filePath && now - guidanceCache.at < 2000) return guidanceCache.text;
  try {
    const text = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8').trim() : '';
    guidanceCache = { path: filePath, at: now, text };
    return text;
  } catch { return ''; }
}

function detectWorkspaceStackSummary(): string {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!root) return 'Unknown workspace stack';
  const markers = [
    'package.json',
    'tsconfig.json',
    'Cargo.toml',
    'pyproject.toml',
    'requirements.txt',
    'go.mod',
    'pom.xml',
    'build.gradle',
  ];
  const found = markers.filter((m) => fs.existsSync(path.join(root, m)));
  return found.length > 0 ? `Detected project files: ${found.join(', ')}` : 'General workspace';
}

export async function generateGuidanceFromRuleset(
  client: LMStudioClient,
  modelId: string,
  signal?: AbortSignal
): Promise<string> {
  const rulesetText = readRulesetTextSync();
  const stackInfo = detectWorkspaceStackSummary();

  const messages: ChatMessage[] = [
    {
      role: 'system',
      content: [
        'You are a pre-processing rule distiller for a coding agent.',
        'Convert the user\'s free-flowing natural language ruleset (if provided) AND appropriate engineering best practices for the detected project stack into a crisp, balanced guidance.md document.',
        'Length target: MEDIUM (neither too tiny nor bloated—around 12 to 22 concise bullet rules grouped into 3–4 short sections, ~250–450 words total).',
        'Preserve the exact intent of every user rule (such as file line-count caps, approval gates, style, or testing rules).',
        'If the user specifies a maximum file line count (e.g. 100 lines), include an exact metadata comment at the top: <!-- max_file_lines: 100 --> and state that exceeding it requires human approval with a strong justification.',
        'Return ONLY clean Markdown for guidance.md (no <think> tags, no outer code fences).',
      ].join('\n'),
    },
    {
      role: 'user',
      content: [
        stackInfo,
        rulesetText
          ? `User Ruleset (.studio_companion/config/ruleset.md):\n${rulesetText}`
          : 'No custom user ruleset provided; generate sensible, balanced default best-practice guidance for this stack.',
      ].join('\n\n'),
    },
  ];

  let distilled = '';
  if (rulesetText) {
    try {
      const timeoutSig = AbortSignal.timeout(30000);
      const sig = signal ? AbortSignal.any([signal, timeoutSig]) : timeoutSig;
      distilled = (await client.completeOnce(modelId, messages, sig))
        .replace(/<think>[\s\S]*?<\/think>/gi, '')
        .trim();
    } catch (err) {
      logWarn('Ruleset', 'LLM guidance distillation failed; using structured fallback', err);
    }
  }

  if (!distilled) {
    distilled = [
      '# Project Guidance',
      '',
      '## Stack & Structure',
      `- ${stackInfo}`,
      '- Keep modules focused, cohesive, and easy to review.',
      '',
      '## User Rules',
      rulesetText || '- Follow clean code and language best practices.',
      '',
      '## Verification',
      '- Run relevant tests/typechecks before finishing.',
    ].join('\n');
  }

  await writeScratchFile('guidance.md', distilled);
  guidanceCache = null;
  logInfo('Ruleset', 'Generated .studio_companion/scratch_pad/guidance.md');
  return distilled;
}

export async function hasGuidanceOrRuleset(): Promise<boolean> {
  const existingGuidance = await readScratchFile('guidance.md');
  if (existingGuidance.trim()) return true;
  if (readRulesetTextSync().trim()) return true;
  return false;
}

export * from '../permissions/fileLimitGuard';
