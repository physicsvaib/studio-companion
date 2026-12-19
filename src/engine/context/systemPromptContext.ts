import * as fs from 'fs';
import * as path from 'path';
import { getRuntimeHost } from '../../core/host/runtimeHost';
import { logWarn } from '../../core/logging/logger';

function readScratchTail(root: string, rel: string, limit: number): string {
  try {
    const filePath = path.join(root, '.studio_companion', 'scratch_pad', rel);
    if (!fs.existsSync(filePath)) return '';
    const text = fs.readFileSync(filePath, 'utf8').trim();
    if (!text || /^#[^\n]+\n+_(None yet|No pending tasks|Not selected)\._$/i.test(text)) return '';
    return text.length > limit ? text.slice(-limit) : text;
  } catch (err) {
    logWarn('SystemPrompt', `Failed reading scratchpad file ${rel}`, err);
    return '';
  }
}

export function readRecentScratchDigest(): string {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return '';
  const entries: Array<[string, number, string]> = [
    ['user_queries.md', 1800, 'User Queries & Steering History (.studio_companion/scratch_pad/user_queries.md)'],
    ['completed.md', 1200, 'Completed Work Record (.studio_companion/scratch_pad/completed.md)'],
    ['goal.md', 400, 'Current Goal'],
    ['handoff.md', 600, 'Active Handoff Tasks'],
    ['work_log.md', 700, 'Recent Work Log'],
  ];
  return entries
    .map(([rel, limit, label]) => {
      const text = readScratchTail(root, rel, limit);
      return text ? `${label}:\n${text}` : '';
    })
    .filter(Boolean)
    .join('\n\n');
}

export function readCompletedRecordDigest(queriesFile = 'user_queries.md', completedFile = 'completed.md'): string {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return '';
  const out: string[] = [];
  const queries = readScratchTail(root, queriesFile, 1800);
  if (queries) out.push(`User Queries & Steering History (.studio_companion/scratch_pad/${queriesFile}):\n${queries}`);
  const completed = readScratchTail(root, completedFile, 1200);
  if (completed) out.push(`Completed Work Record (.studio_companion/scratch_pad/${completedFile}):\n${completed}`);
  return out.join('\n\n');
}

export function readCustomSystemInstructions(): string {
  const parts: string[] = [];
  const globalCustom = (getRuntimeHost().getSetting<string>('customSystemPrompt') || '').trim();
  if (globalCustom) parts.push(`Global Custom Instructions:\n${globalCustom}`);

  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return parts.join('\n\n');
  const cfgPath = path.join(root, '.studio_companion', 'config', 'system_prompt.md');
  const legacyPath = path.join(root, '.studio_companion', 'system_prompt.md');
  const target = fs.existsSync(cfgPath) ? cfgPath : legacyPath;
  try {
    if (fs.existsSync(target)) {
      const text = fs.readFileSync(target, 'utf8').trim();
      if (text) parts.push(`Project Instructions (.studio_companion/config/system_prompt.md):\n${text}`);
    }
  } catch (err) {
    logWarn('SystemPrompt', 'Failed reading project system_prompt.md', err);
  }
  return parts.join('\n\n');
}
