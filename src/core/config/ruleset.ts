import * as fs from 'fs';
import * as path from 'path';
import { readScratchFile } from '../../infra/storage/scratchpad';
import { getRuntimeHost } from '../host/runtimeHost';
import { logWarn } from '../logging/logger';

const RULESET_REL = ['.studio_companion', 'config', 'ruleset.md'];
export const DEFAULT_RULESET_TEMPLATE = `# Project Ruleset (Free-Flowing Natural Language)

Write any rules or constraints in plain English below. Studio Companion's pre-process step will distill them + stack best practices into .studio_companion/scratch_pad/guidance.md.

Example rules (edit or replace freely):
- Keep files modular and concise; no file should exceed 100 lines unless there is a strong reason and I approve it.
- Prefer clean, readable code with explicit error handling and no silent catches.
`;

export function getRulesetPath(): string | null {
  const root = getRuntimeHost().getWorkspaceRoot();
  return root ? path.join(root, ...RULESET_REL) : null;
}

export async function ensureRulesetFile(initialContent = DEFAULT_RULESET_TEMPLATE): Promise<string | null> {
  const filePath = getRulesetPath();
  if (!filePath) return null;
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    if (!fs.existsSync(filePath)) fs.writeFileSync(filePath, initialContent, 'utf8');
    return filePath;
  } catch (err) {
    logWarn('Ruleset', 'Failed ensuring ruleset.md', err);
    return null;
  }
}

let rulesetCache: { path: string; at: number; text: string } | null = null;
export function readRulesetTextSync(): string {
  const filePath = getRulesetPath();
  if (!filePath) return '';
  const now = Date.now();
  if (rulesetCache && rulesetCache.path === filePath && now - rulesetCache.at < 2000) return rulesetCache.text;
  try {
    const text = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8').trim() : '';
    rulesetCache = { path: filePath, at: now, text };
    return text;
  } catch (err) {
    void err;
    return '';
  }
}

let guidanceCache: { path: string; at: number; text: string } | null = null;
export function clearGuidanceCache(): void {
  guidanceCache = null;
}

export function readGuidanceTextSync(): string {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return '';
  const filePath = path.join(root, '.studio_companion', 'scratch_pad', 'guidance.md');
  const now = Date.now();
  if (guidanceCache && guidanceCache.path === filePath && now - guidanceCache.at < 2000) return guidanceCache.text;
  try {
    const text = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8').trim() : '';
    guidanceCache = { path: filePath, at: now, text };
    return text;
  } catch (err) {
    void err;
    return '';
  }
}

export async function hasGuidanceOrRuleset(): Promise<boolean> {
  const existingGuidance = await readScratchFile('guidance.md');
  if (existingGuidance.trim()) return true;
  if (readRulesetTextSync().trim()) return true;
  return false;
}

export { generateGuidanceFromRuleset } from './guidanceGenerator';
export * from '../permissions/fileLimitGuard';
export * from './designRules';
