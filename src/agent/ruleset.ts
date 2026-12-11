import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { LMStudioClient } from '../lmstudio/client';
import { ChatMessage } from '../lmstudio/types';
import { logInfo, logWarn } from '../logger';
import { readScratchFile, writeScratchFile } from './scratchpad';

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

export function readRulesetTextSync(): string {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!root) return '';
  const filePath = path.join(root, ...RULESET_REL);
  try {
    return fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8').trim() : '';
  } catch {
    return '';
  }
}

export function readGuidanceTextSync(): string {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!root) return '';
  const filePath = path.join(root, '.studio_companion', 'scratch_pad', 'guidance.md');
  try {
    return fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8').trim() : '';
  } catch {
    return '';
  }
}

export function extractMaxFileLinesLimit(): number | null {
  const guidance = readGuidanceTextSync();
  const ruleset = readRulesetTextSync();
  const combined = `${guidance}\n${ruleset}`;
  const metaMatch = combined.match(/max_file_lines\s*:\s*(\d+)/i);
  if (metaMatch) {
    const n = Number(metaMatch[1]);
    if (Number.isFinite(n) && n >= 20) return n;
  }
  const nlpMatch = combined.match(
    /(?:no\s+files?\s+(?:should\s+be\s+)?(?:beyond|over|exceed(?:ing)?)|max(?:imum)?\s+file\s+(?:length|lines?)\s*(?:of|:)?)\s*(\d+)\s*lines?/i
  );
  if (nlpMatch) {
    const n = Number(nlpMatch[1]);
    if (Number.isFinite(n) && n >= 20) return n;
  }
  return null;
}

export function estimateResultingFileLines(toolName: string, args: Record<string, unknown>): number | null {
  const relPath = String(args.path || '');
  if (!relPath) return null;
  if (toolName === 'create_file') {
    return String(args.content ?? '').split('\n').length;
  }
  const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!root) return null;
  const fullPath = path.join(root, path.normalize(relPath).replace(/^(\.\.[/\\])+/, ''));
  let original = '';
  try {
    if (fs.existsSync(fullPath)) {
      original = fs.readFileSync(fullPath, 'utf8');
    }
  } catch {
    return null;
  }
  if (toolName === 'edit_file') {
    const oldText = String(args.oldText ?? '');
    const newText = String(args.newText ?? '');
    if (!oldText || !original.includes(oldText)) return null;
    return original.replace(oldText, newText).split('\n').length;
  }
  if (toolName === 'replace_lines') {
    const lines = original.split('\n');
    const start = Math.max(1, Number(args.startLine) || 1);
    const end = Math.min(lines.length, Number(args.endLine) || start);
    const newLines = String(args.newText ?? '').split('\n');
    lines.splice(start - 1, end - start + 1, ...newLines);
    return lines.length;
  }
  return null;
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
  try {
    distilled = (await client.completeOnce(modelId, messages, signal))
      .replace(/<think>[\s\S]*?<\/think>/gi, '')
      .trim();
  } catch (err) {
    logWarn('Ruleset', 'LLM guidance distillation failed; using structured fallback', err);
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
  logInfo('Ruleset', 'Generated .studio_companion/scratch_pad/guidance.md');
  return distilled;
}

export async function hasGuidanceOrRuleset(): Promise<boolean> {
  const existingGuidance = await readScratchFile('guidance.md');
  if (existingGuidance.trim()) return true;
  if (readRulesetTextSync().trim()) return true;
  return false;
}

export function detectShellFileWrite(command: string): boolean {
  const cleaned = command
    .replace(/2>&1|1>&2|>&2/g, '')
    .replace(/>>?\s*\/dev\/null/gi, '');
  if (/(?:^|\s)(?:>>?|tee\s+)/.test(cleaned)) return true;
  if (/\bcat\s+<</.test(cleaned)) return true;
  return false;
}
