import * as fs from 'fs';
import * as path from 'path';
import { logWarn } from '../../../core/logging/logger';
import { LedgerStep } from './taskLedger';
import { WorkspaceIndex } from './workspaceIndex';

export interface RawPlanJson {
  files_to_read?: string[];
  test_command?: string | null;
  steps?: Array<{ title?: string; action?: 'create' | 'edit' | 'command'; targetPath?: string; description?: string }>;
}

export function stripThinkAndFences(raw: string): string {
  const noThink = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const fenced = noThink.match(/^```[a-zA-Z0-9_-]*\n([\s\S]*?)\n```$/);
  return (fenced ? fenced[1] : noThink).trim();
}

export function parseJsonBlock<T>(raw: string): T | null {
  const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const match = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/)?.[1] || cleaned.match(/\{[\s\S]*\}/)?.[0] || cleaned;
  try {
    return JSON.parse(match) as T;
  } catch {
    return null;
  }
}

export function readFilesMap(root: string, relPaths: string[], validSet: Set<string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const rel of relPaths.slice(0, 6)) {
    if (!validSet.has(rel)) continue;
    try {
      const full = path.join(root, rel);
      if (fs.existsSync(full) && !fs.statSync(full).isDirectory()) out[rel] = fs.readFileSync(full, 'utf8').slice(0, 3500);
    } catch (err) {
      logWarn('AutoSM', `Failed reading ${rel}`, err);
    }
  }
  return out;
}

export function buildLedgerSteps(rawSteps: NonNullable<RawPlanJson['steps']>): LedgerStep[] {
  return rawSteps.slice(0, 4).map((s, i) => ({
    id: `step_${i + 1}`,
    title: String(s.title || `Step ${i + 1}`),
    action: s.action === 'edit' || s.action === 'command' ? s.action : 'create',
    targetPath: String(s.targetPath || ''),
    description: String(s.description || s.title || ''),
    status: 'pending',
  }));
}

export function buildAutoPlanPrompt(goal: string, idx: WorkspaceIndex, readMap: Record<string, string>): string {
  return [
    `Goal: ${goal}`,
    `Manifest & Env:\n${idx.manifestSummary}`,
    `Detected Test Command: ${idx.testCommand || 'none'}`,
    `Workspace Files (ONLY reference existing paths from this list when reading/editing):\n${idx.workspaceFiles.slice(0, 140).join('\n')}`,
    Object.keys(readMap).length ? `Preloaded Files:\n${Object.entries(readMap).map(([k, v]) => `--- ${k} ---\n${v}`).join('\n\n')}` : '',
    'Return ONLY valid JSON: {"files_to_read":["..."],"test_command":"...or null","steps":[{"title":"...","action":"create|edit|command","targetPath":"file path or exact shell command for command action","description":"..."}]} (max 4 steps, strictly ONE single feature only).',
  ].filter(Boolean).join('\n\n');
}
